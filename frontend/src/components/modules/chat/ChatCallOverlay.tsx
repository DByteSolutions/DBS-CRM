'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Phone,
  PhoneOff,
  Video,
  VideoOff,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  RefreshCw,
  X,
} from 'lucide-react';
import { sendCallSignal } from '@/lib/chatApi';

export interface ActiveCallSession {
  conversationId: string;
  conversationName: string;
  callType: 'audio' | 'video';
  direction: 'outgoing' | 'incoming';
  peerName: string;
  peerEmployeeId?: string;
  status: 'ringing' | 'connecting' | 'connected' | 'ended';
}

interface ChatCallOverlayProps {
  call: ActiveCallSession | null;
  incomingSignals: any[];
  onConsumeSignals: () => void;
  onAcceptIncoming: () => void;
  onConnected: () => void;
  onEndCall: (durationSec: number) => void;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    ...(process.env.NEXT_PUBLIC_TURN_URL
      ? [
          {
            urls: process.env.NEXT_PUBLIC_TURN_URL,
            username: process.env.NEXT_PUBLIC_TURN_USERNAME,
            credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL,
          },
        ]
      : [
          {
            urls: 'turn:openrelay.metered.ca:80',
            username: 'openrelayproject',
            credential: 'openrelayproject',
          },
          {
            urls: 'turn:openrelay.metered.ca:443',
            username: 'openrelayproject',
            credential: 'openrelayproject',
          },
          {
            urls: 'turns:openrelay.metered.ca:443?transport=tcp',
            username: 'openrelayproject',
            credential: 'openrelayproject',
          },
        ]),
  ],
  iceCandidatePoolSize: 4,
};

export function ChatCallOverlay({
  call,
  incomingSignals,
  onConsumeSignals,
  onAcceptIncoming,
  onConnected,
  onEndCall,
}: ChatCallOverlayProps) {
  const [micMuted, setMicMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [mediaReady, setMediaReady] = useState(false);
  const [hasLocalVideo, setHasLocalVideo] = useState(false);
  const [hasLocalAudio, setHasLocalAudio] = useState(false);
  const [hasRemoteVideo, setHasRemoteVideo] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [iceStatus, setIceStatus] = useState<'idle' | 'checking' | 'connected' | 'failed'>('idle');
  const [micLevel, setMicLevel] = useState(0);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const pendingOfferRef = useRef<any | null>(null);
  const micAnalyserRef = useRef<{ ctx: AudioContext; rafId: number } | null>(null);
  const onConnectedRef = useRef(onConnected);
  onConnectedRef.current = onConnected;

  const callKey = call ? `${call.conversationId}:${call.direction}:${call.callType}` : null;

  const attachLocalStreamToVideo = useCallback((stream: MediaStream | null) => {
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
      if (stream) {
        localVideoRef.current.play().catch(() => {});
      }
    }
  }, []);

  const stopMicMeter = useCallback(() => {
    if (micAnalyserRef.current) {
      cancelAnimationFrame(micAnalyserRef.current.rafId);
      micAnalyserRef.current.ctx.close().catch(() => {});
      micAnalyserRef.current = null;
    }
    setMicLevel(0);
  }, []);

  const startMicMeter = useCallback(
    (stream: MediaStream) => {
      stopMicMeter();
      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length === 0) return;

      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);

        let rafId = 0;
        const tick = () => {
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i];
          const avg = sum / data.length;
          setMicLevel(Math.min(100, Math.round((avg / 90) * 100)));
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
        micAnalyserRef.current = { ctx, rafId };
      } catch {
        // Ignore AudioContext restrictions
      }
    },
    [stopMicMeter]
  );

  const acquireLocalMedia = useCallback(
    async (callType: 'audio' | 'video'): Promise<MediaStream | null> => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setMediaError('Microphone/camera access requires HTTPS or localhost in this browser.');
        setMediaReady(true);
        return null;
      }

      setMediaError(null);
      let stream: MediaStream | null = null;

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video:
            callType === 'video'
              ? { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }
              : false,
        });
      } catch (err: any) {
        if (callType === 'video') {
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              audio: {
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
              },
              video: false,
            });
            setMediaError('Camera unavailable or blocked — continuing with voice mic only.');
          } catch (audioErr: any) {
            const msg = String(audioErr?.message || err?.message || '');
            if (msg.toLowerCase().includes('system')) {
              setMediaError(
                'Blocked by macOS Privacy settings. Open System Settings → Privacy & Security → Microphone & Camera, enable your browser, then click Retry.'
              );
            } else if (audioErr?.name === 'NotAllowedError' || err?.name === 'NotAllowedError') {
              setMediaError(
                'Browser blocked Microphone & Camera. Click the site-settings icon to the left of localhost:3000 in the address bar, set Camera & Microphone to Allow, then click Retry.'
              );
            } else {
              setMediaError(msg || 'Microphone & camera unavailable.');
            }
          }
        } else {
          const msg = String(err?.message || '');
          if (msg.toLowerCase().includes('system')) {
            setMediaError(
              'Blocked by macOS Privacy settings. Open System Settings → Privacy & Security → Microphone, enable your browser, then click Retry.'
            );
          } else if (err?.name === 'NotAllowedError') {
            setMediaError(
              'Browser blocked Microphone. Click the site-settings icon to the left of localhost:3000 in the address bar, set Microphone to Allow, then click Retry.'
            );
          } else {
            setMediaError(msg || 'Microphone unavailable or not connected.');
          }
        }
      }

      if (stream) {
        // Stop any previous stream before replacing
        localStreamRef.current?.getTracks().forEach((t) => t.stop());
        localStreamRef.current = stream;
        setHasLocalAudio(stream.getAudioTracks().length > 0);
        setHasLocalVideo(stream.getVideoTracks().length > 0);
        setMicMuted(false);
        setCamOff(stream.getVideoTracks().length === 0);
        attachLocalStreamToVideo(stream);
        startMicMeter(stream);

        // If PeerConnection already exists (e.g. user clicked Retry), attach tracks
        if (pcRef.current) {
          const senders = pcRef.current.getSenders();
          for (const track of stream.getTracks()) {
            const existing = senders.find((s) => s.track?.kind === track.kind);
            if (existing) {
              await existing.replaceTrack(track).catch(() => {});
            } else {
              pcRef.current.addTrack(track, stream);
            }
          }
        }
      } else {
        setHasLocalAudio(false);
        setHasLocalVideo(false);
      }

      setMediaReady(true);
      return stream;
    },
    [attachLocalStreamToVideo, startMicMeter]
  );

  const cleanupCall = useCallback(() => {
    stopMicMeter();
    pendingIceRef.current = [];
    pendingOfferRef.current = null;
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    remoteStreamRef.current = null;
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    setMediaReady(false);
    setHasLocalAudio(false);
    setHasLocalVideo(false);
    setHasRemoteVideo(false);
    setAudioBlocked(false);
    setIceStatus('idle');
    setMediaError(null);
    setMicMuted(false);
    setCamOff(false);
    setSpeakerMuted(false);
  }, [stopMicMeter]);

  // Elapsed call timer
  useEffect(() => {
    if (!call || call.status !== 'connected') {
      setElapsedSec(0);
      return;
    }
    const timer = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [call?.status]);

  // Step 1: Acquire mic & camera immediately on outgoing call (just like WhatsApp),
  // or when incoming call is accepted (connecting/connected).
  useEffect(() => {
    if (!call) {
      cleanupCall();
      return;
    }
    const shouldAcquire =
      call.direction === 'outgoing' ||
      call.status === 'connecting' ||
      call.status === 'connected';

    if (!shouldAcquire || localStreamRef.current || mediaReady) {
      return;
    }

    let cancelled = false;
    acquireLocalMedia(call.callType).then((stream) => {
      if (cancelled && stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    });

    return () => {
      cancelled = true;
    };
  }, [callKey, call?.direction, call?.status, call?.callType, mediaReady, acquireLocalMedia, cleanupCall]);

  // Re-attach local video stream whenever video element mounts
  useEffect(() => {
    if (call?.callType === 'video' && localStreamRef.current) {
      attachLocalStreamToVideo(localStreamRef.current);
    }
  }, [call?.callType, call?.status, hasLocalVideo, attachLocalStreamToVideo]);

  // Subtle WhatsApp-style Web Audio ringback / incoming ringtone while ringing
  useEffect(() => {
    if (!call || call.status !== 'ringing') return;
    let ctx: AudioContext | null = null;
    let intervalId: ReturnType<typeof setInterval> | null = null;

    const playTone = () => {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        if (!ctx) ctx = new AudioCtx();
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';

        if (call.direction === 'outgoing') {
          // Soft ringback pulse
          osc.frequency.setValueAtTime(440, now);
          gain.gain.setValueAtTime(0.03, now);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.65);
        } else {
          // Pleasant two-note incoming chime
          osc.frequency.setValueAtTime(523.25, now);
          osc.frequency.setValueAtTime(659.25, now + 0.18);
          gain.gain.setValueAtTime(0.05, now);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.5);
        }
      } catch {
        // Autoplay policy may block before user gesture; ignore
      }
    };

    playTone();
    intervalId = setInterval(playTone, call.direction === 'outgoing' ? 2800 : 2200);

    return () => {
      if (intervalId) clearInterval(intervalId);
      if (ctx) ctx.close().catch(() => {});
    };
  }, [call?.status, call?.direction]);

  const handleOfferSignal = useCallback(
    async (pc: RTCPeerConnection, signal: any, activeCall: ActiveCallSession) => {
      await pc.setRemoteDescription(new RTCSessionDescription(signal.data));
      for (const ice of pendingIceRef.current) {
        await pc.addIceCandidate(new RTCIceCandidate(ice)).catch(() => {});
      }
      pendingIceRef.current = [];
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await sendCallSignal(activeCall.conversationId, {
        signalType: 'webrtc_answer',
        callType: activeCall.callType,
        targetEmployeeId: signal.fromEmployeeId || activeCall.peerEmployeeId,
        data: answer,
      });
    },
    []
  );

  // Step 2: Initialize WebRTC peer connection once call is accepted (connecting/connected) AND media attempt finished
  useEffect(() => {
    if (!call || (call.status !== 'connecting' && call.status !== 'connected')) {
      return;
    }
    if (!mediaReady || pcRef.current) return;

    let cancelled = false;
    (async () => {
      try {
        const pc = new RTCPeerConnection(RTC_CONFIG);
        pcRef.current = pc;

        const stream = localStreamRef.current;
        if (stream) {
          stream.getTracks().forEach((track) => pc.addTrack(track, stream));
        }

        pc.ontrack = (event) => {
          const remoteStream = event.streams?.[0] || remoteStreamRef.current || new MediaStream();
          if (!remoteStream.getTracks().some((t) => t.id === event.track.id)) {
            remoteStream.addTrack(event.track);
          }
          remoteStreamRef.current = remoteStream;

          if (event.track.kind === 'video') {
            setHasRemoteVideo(true);
            event.track.onunmute = () => setHasRemoteVideo(true);
            event.track.onended = () => setHasRemoteVideo(false);
          }
          if (remoteVideoRef.current) {
            remoteVideoRef.current.srcObject = remoteStream;
            remoteVideoRef.current.play().catch(() => {});
          }
          if (remoteAudioRef.current) {
            remoteAudioRef.current.srcObject = remoteStream;
            remoteAudioRef.current.play().catch(() => setAudioBlocked(true));
          }
        };

        pc.oniceconnectionstatechange = () => {
          const st = pc.iceConnectionState;
          if (st === 'checking' || st === 'new') {
            setIceStatus('checking');
          } else if (st === 'connected' || st === 'completed') {
            setIceStatus('connected');
            onConnectedRef.current();
          } else if (st === 'failed') {
            setIceStatus('failed');
            pc.restartIce?.();
          } else if (st === 'disconnected') {
            setIceStatus('checking');
          }
        };

        pc.onconnectionstatechange = () => {
          if (pc.connectionState === 'connected') {
            setIceStatus('connected');
            onConnectedRef.current();
          } else if (pc.connectionState === 'failed') {
            setIceStatus('failed');
          }
        };

        pc.onicecandidate = (event) => {
          if (event.candidate) {
            sendCallSignal(call.conversationId, {
              signalType: 'webrtc_ice',
              callType: call.callType,
              targetEmployeeId: call.peerEmployeeId,
              data: event.candidate.toJSON(),
            }).catch(() => {});
          }
        };

        if (call.direction === 'outgoing') {
          const offer = await pc.createOffer({
            offerToReceiveAudio: true,
            offerToReceiveVideo: call.callType === 'video',
          });
          if (cancelled) return;
          await pc.setLocalDescription(offer);
          await sendCallSignal(call.conversationId, {
            signalType: 'webrtc_offer',
            callType: call.callType,
            targetEmployeeId: call.peerEmployeeId,
            data: offer,
          });
        } else if (pendingOfferRef.current) {
          const offerSignal = pendingOfferRef.current;
          pendingOfferRef.current = null;
          await handleOfferSignal(pc, offerSignal, call);
        }
      } catch (err: any) {
        setMediaError(err?.message || 'Unable to establish call connection.');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    call?.conversationId,
    call?.status,
    call?.direction,
    call?.callType,
    call?.peerEmployeeId,
    mediaReady,
    handleOfferSignal,
  ]);

  // Step 3: Drain ALL incoming WebRTC signals in FIFO order (never drop batched ICE/offer/answer signals)
  useEffect(() => {
    if (!call || incomingSignals.length === 0) return;
    const batch = [...incomingSignals];
    onConsumeSignals();
    const pc = pcRef.current;

    (async () => {
      for (const sig of batch) {
        try {
          if (sig.signalType === 'webrtc_offer') {
            if (pc) {
              await handleOfferSignal(pc, sig, call);
            } else {
              pendingOfferRef.current = sig;
            }
          } else if (sig.signalType === 'webrtc_answer' && pc) {
            await pc.setRemoteDescription(new RTCSessionDescription(sig.data));
            for (const ice of pendingIceRef.current) {
              await pc.addIceCandidate(new RTCIceCandidate(ice)).catch(() => {});
            }
            pendingIceRef.current = [];
          } else if (sig.signalType === 'webrtc_ice' && sig.data) {
            if (pc && pc.remoteDescription) {
              await pc.addIceCandidate(new RTCIceCandidate(sig.data));
            } else {
              pendingIceRef.current.push(sig.data);
            }
          }
        } catch {
          // Ignore transient signaling errors
        }
      }
    })();
  }, [incomingSignals, call, handleOfferSignal, onConsumeSignals]);

  if (!call) return null;

  const toggleMic = () => {
    const next = !micMuted;
    setMicMuted(next);
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
  };

  const toggleCam = () => {
    const next = !camOff;
    setCamOff(next);
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = !next;
    });
  };

  const toggleSpeaker = () => {
    const next = !speakerMuted;
    setSpeakerMuted(next);
    if (remoteAudioRef.current) remoteAudioRef.current.muted = next;
    if (remoteVideoRef.current) remoteVideoRef.current.muted = next;
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const initials = call.peerName
    .split(' ')
    .map((n) => n[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />
      <div className="w-full max-w-lg bg-slate-900 text-white rounded-2xl shadow-2xl border border-slate-700 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
            {call.callType === 'video' ? (
              <Video className="w-4 h-4 text-blue-400" />
            ) : (
              <Phone className="w-4 h-4 text-emerald-400" />
            )}
            <span>{call.callType === 'video' ? 'Video Call' : 'Voice Call'}</span>
            {hasLocalAudio && !micMuted && (
              <span className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[10px] font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Mic Live
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              cleanupCall();
              onEndCall(elapsedSec);
            }}
            className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 flex flex-col items-center text-center space-y-4">
          {call.callType === 'video' ? (
            <div className="relative w-full h-64 bg-slate-800 rounded-xl overflow-hidden border border-slate-700 flex items-center justify-center">
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover transition-opacity ${
                  hasRemoteVideo ? 'opacity-100' : 'opacity-0 pointer-events-none'
                }`}
              />
              {!hasRemoteVideo && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-400">
                  <div className="w-16 h-16 rounded-full bg-blue-600/20 border-2 border-blue-500 text-blue-300 flex items-center justify-center text-xl font-bold">
                    {initials}
                  </div>
                  <span className="text-xs">
                    {iceStatus === 'failed'
                      ? 'Network blocked peer-to-peer media (NAT/firewall).'
                      : call.status === 'connected'
                      ? 'Peer camera is off'
                      : call.direction === 'incoming' && call.status === 'ringing'
                      ? 'Incoming video call...'
                      : 'Waiting for peer video...'}
                  </span>
                </div>
              )}

              {/* Local PIP preview */}
              <div className="w-32 h-24 rounded-lg border border-slate-600 absolute bottom-2.5 right-2.5 bg-slate-900 overflow-hidden shadow-lg flex items-center justify-center">
                <video
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className={`w-full h-full object-cover scale-x-[-1] ${
                    hasLocalVideo && !camOff ? 'block' : 'hidden'
                  }`}
                />
                {(!hasLocalVideo || camOff) && (
                  <div className="flex flex-col items-center gap-1 text-slate-400">
                    <VideoOff className="w-4 h-4" />
                    <span className="text-[10px]">
                      {camOff ? 'Camera Off' : 'No Camera'}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="relative flex flex-col items-center">
              <div
                className={`w-22 h-22 w-20 h-20 rounded-full bg-blue-600/20 border-2 border-blue-500 text-blue-300 flex items-center justify-center text-2xl font-bold ${
                  call.status === 'ringing' ? 'animate-pulse' : ''
                }`}
              >
                {initials}
              </div>
              {hasLocalAudio && !micMuted && (
                <div className="mt-3 flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800 border border-slate-700">
                  <Mic className="w-3 h-3 text-emerald-400" />
                  <div className="w-20 h-1.5 bg-slate-700 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-400 transition-all duration-75"
                      style={{ width: `${Math.max(8, micLevel)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div>
            <h3 className="text-base font-bold text-white">{call.conversationName}</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {call.direction === 'incoming' && call.status === 'ringing'
                ? `${call.peerName} is calling...`
                : call.status === 'ringing'
                ? 'Ringing...'
                : call.status === 'connecting'
                ? 'Connecting...'
                : `Connected • ${formatTimer(elapsedSec)}`}
            </p>
          </div>

          {audioBlocked && (
            <button
              type="button"
              onClick={() => {
                remoteAudioRef.current?.play().then(() => setAudioBlocked(false)).catch(() => {});
              }}
              className="w-full text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg px-3 py-2 cursor-pointer"
            >
              Tap to Enable Call Audio
            </button>
          )}

          {mediaError && (
            <div className="w-full text-[11px] text-amber-300 bg-amber-950/60 border border-amber-800 rounded-lg px-3 py-2 flex items-center justify-between gap-2">
              <span className="text-left">{mediaError}</span>
              <button
                type="button"
                onClick={() => acquireLocalMedia(call.callType)}
                className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded bg-amber-800/70 hover:bg-amber-700 text-white font-medium cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                Retry
              </button>
            </div>
          )}

          <div className="flex items-center gap-3 pt-2">
            {call.direction === 'incoming' && call.status === 'ringing' ? (
              <>
                <button
                  type="button"
                  onClick={onAcceptIncoming}
                  className="px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
                >
                  <Phone className="w-4 h-4" />
                  <span>Accept</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    cleanupCall();
                    onEndCall(elapsedSec);
                  }}
                  className="px-5 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
                >
                  <PhoneOff className="w-4 h-4" />
                  <span>Decline</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={toggleMic}
                  className={`p-3 rounded-full border cursor-pointer ${
                    micMuted || !hasLocalAudio
                      ? 'bg-amber-600 border-amber-500 text-white'
                      : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                  }`}
                  title={micMuted ? 'Unmute Mic' : 'Mute Mic'}
                >
                  {micMuted || !hasLocalAudio ? (
                    <MicOff className="w-4 h-4" />
                  ) : (
                    <Mic className="w-4 h-4" />
                  )}
                </button>

                {call.callType === 'video' && (
                  <button
                    type="button"
                    onClick={toggleCam}
                    className={`p-3 rounded-full border cursor-pointer ${
                      camOff || !hasLocalVideo
                        ? 'bg-amber-600 border-amber-500 text-white'
                        : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                    }`}
                    title={camOff ? 'Turn Camera On' : 'Turn Camera Off'}
                  >
                    {camOff || !hasLocalVideo ? (
                      <VideoOff className="w-4 h-4" />
                    ) : (
                      <Video className="w-4 h-4" />
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={toggleSpeaker}
                  className={`p-3 rounded-full border cursor-pointer ${
                    speakerMuted
                      ? 'bg-amber-600 border-amber-500 text-white'
                      : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                  }`}
                  title={speakerMuted ? 'Unmute Speaker' : 'Mute Speaker'}
                >
                  {speakerMuted ? (
                    <VolumeX className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    cleanupCall();
                    onEndCall(elapsedSec);
                  }}
                  className="px-5 py-3 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
                >
                  <PhoneOff className="w-4 h-4" />
                  <span>End Call</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
