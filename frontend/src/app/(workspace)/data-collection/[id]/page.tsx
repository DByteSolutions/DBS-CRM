'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function DataCollectionDetailPage({ params }: { params: { id: string } }) {
  const router = useRouter();

  useEffect(() => {
    if (params?.id) {
      router.replace(`/data-collection?prospectId=${params.id}`);
    } else {
      router.replace('/data-collection');
    }
  }, [params?.id, router]);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center">
      <div className="text-xs text-slate-500 font-medium">Opening prospect details...</div>
    </div>
  );
}
