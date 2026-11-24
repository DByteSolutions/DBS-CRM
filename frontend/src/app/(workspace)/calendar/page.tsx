'use client';

import React, { useState, useMemo } from 'react';
import { PageContainer } from '@/components/layout/PageContainer';
import { CalendarHeader } from '@/components/modules/calendar/CalendarHeader';
import { CalendarKpiCards } from '@/components/modules/calendar/CalendarKpiCards';
import { CalendarFilters } from '@/components/modules/calendar/CalendarFilters';
import { CalendarMonthView } from '@/components/modules/calendar/CalendarMonthView';
import { CalendarWeekView } from '@/components/modules/calendar/CalendarWeekView';
import { CalendarAgendaView } from '@/components/modules/calendar/CalendarAgendaView';
import { TeamCalendarPanel } from '@/components/modules/calendar/TeamCalendarPanel';
import { EventFormModal } from '@/components/modules/calendar/EventFormModal';
import { EventDetailsModal } from '@/components/modules/calendar/EventDetailsModal';
import { useCalendar } from '@/context/CalendarContext';
import { useTeam } from '@/context/TeamContext';
import { useRolePreview } from '@/context/RolePreviewContext';
import {
  CalendarViewType,
  CalendarScope,
  UnifiedCalendarItem,
  CalendarEvent,
} from '@/types/calendar';
import {
  CANONICAL_TODAY_STR,
  getWeekDates,
} from '@/lib/calendarSelectors';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export default function CalendarPage() {
  const { role, mockUser } = useRolePreview();
  const {
    events,
    unifiedItems,
    kpis,
    filterState,
    setFilterState,
    resetFilters,
    canViewTeamCalendar,
    completeCalendarItem,
    getEventById,
  } = useCalendar();
  const { employees, teams } = useTeam();

  // Navigation date state (Default: November 2026, 24 Nov)
  const [currentYear, setCurrentYear] = useState(2026);
  const [currentMonthIndex, setCurrentMonthIndex] = useState(10); // 0-indexed (10 is Nov)
  const [selectedDate, setSelectedDate] = useState(CANONICAL_TODAY_STR);
  const [viewMode, setViewMode] = useState<CalendarViewType>('month');
  const [calendarScope, setCalendarScope] = useState<CalendarScope>('my_calendar');

  // Modals state
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [selectedItemDetails, setSelectedItemDetails] = useState<UnifiedCalendarItem | null>(null);
  const [eventToEdit, setEventToEdit] = useState<CalendarEvent | null>(null);
  const [modalDefaultDate, setModalDefaultDate] = useState<string | undefined>(undefined);
  const [modalDefaultTime, setModalDefaultTime] = useState<string | undefined>(undefined);

  // Identify current user canonical employee ID
  const currentActor = useMemo(() => {
    if (role === 'SALES_MANAGER') return { id: 'emp-priya', name: 'Priya Patel' };
    if (role === 'PROJECT_MANAGER') return { id: 'emp-rohan', name: 'Rohan Mehta' };
    if (role === 'HR') return { id: 'emp-neha', name: 'Neha Kapoor' };
    if (role === 'FINANCE') return { id: 'emp-vikram', name: 'Vikram Malhotra' };
    if (role === 'SUPER_ADMIN') return { id: 'emp-aditya', name: 'Aditya Sharma' };
    const matched = employees.find((e) => e.workEmail === mockUser.email || e.fullName === mockUser.name);
    return matched ? { id: matched.id, name: matched.fullName } : { id: 'emp-ananya', name: 'Ananya Gupta' };
  }, [role, mockUser, employees]);

  // Compute current week dates based on selected date
  const weekDates = useMemo(() => {
    return getWeekDates(selectedDate);
  }, [selectedDate]);

  // Current Period Label
  const currentPeriodLabel = useMemo(() => {
    if (viewMode === 'month') {
      return `${MONTH_NAMES[currentMonthIndex]} ${currentYear}`;
    }
    if (viewMode === 'week') {
      const first = weekDates[0].split('-');
      const last = weekDates[6].split('-');
      return `${first[2]} Nov - ${last[2]} Nov ${currentYear}`;
    }
    return `${MONTH_NAMES[currentMonthIndex]} ${currentYear} Agenda`;
  }, [viewMode, currentMonthIndex, currentYear, weekDates]);

  // Period Navigation Actions
  const handlePrevPeriod = () => {
    if (viewMode === 'month' || viewMode === 'agenda') {
      if (currentMonthIndex === 0) {
        setCurrentMonthIndex(11);
        setCurrentYear((prev) => prev - 1);
      } else {
        setCurrentMonthIndex((prev) => prev - 1);
      }
    } else {
      // Week navigation: shift selected date by -7 days
      const [y, m, d] = selectedDate.split('-').map(Number);
      const dt = new Date(y, m - 1, d - 7);
      const newDateStr = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      setSelectedDate(newDateStr);
      setCurrentMonthIndex(dt.getMonth());
      setCurrentYear(dt.getFullYear());
    }
  };

  const handleNextPeriod = () => {
    if (viewMode === 'month' || viewMode === 'agenda') {
      if (currentMonthIndex === 11) {
        setCurrentMonthIndex(0);
        setCurrentYear((prev) => prev + 1);
      } else {
        setCurrentMonthIndex((prev) => prev + 1);
      }
    } else {
      // Week navigation: shift selected date by +7 days
      const [y, m, d] = selectedDate.split('-').map(Number);
      const dt = new Date(y, m - 1, d + 7);
      const newDateStr = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      setSelectedDate(newDateStr);
      setCurrentMonthIndex(dt.getMonth());
      setCurrentYear(dt.getFullYear());
    }
  };

  const handleToday = () => {
    setSelectedDate(CANONICAL_TODAY_STR);
    setCurrentMonthIndex(10); // Nov
    setCurrentYear(2026);
  };

  // KPI card interactive filter click
  const handleKpiFilterClick = (type: 'today' | 'meetings' | 'followUps' | 'overdue' | 'tasksThisWeek' | 'completed') => {
    switch (type) {
      case 'today':
        setSelectedDate(CANONICAL_TODAY_STR);
        setFilterState((prev) => ({ ...prev, selectedEventType: 'All' }));
        break;
      case 'meetings':
        setFilterState((prev) => ({ ...prev, selectedEventType: 'Meeting' }));
        break;
      case 'followUps':
        setFilterState((prev) => ({ ...prev, selectedEventType: 'Lead Follow-up' }));
        break;
      case 'overdue':
        setViewMode('agenda');
        break;
      case 'tasksThisWeek':
        setViewMode('week');
        setFilterState((prev) => ({ ...prev, selectedEventType: 'Task Deadline' }));
        break;
      case 'completed':
        setViewMode('agenda');
        break;
    }
  };

  // Filter unified items according to role, scope, and filters
  const displayedItems = useMemo(() => {
    return unifiedItems.filter((item) => {
      // 1. Role Scoping & Confidentiality Protection
      if (role === 'EMPLOYEE') {
        const isParticipantOrAssignee =
          item.organizerOrAssigneeId === currentActor.id ||
          item.participants.includes(currentActor.name);
        const isPublicTeamEvent = !item.isPrivate && item.type === 'Team Meeting';

        if (!isParticipantOrAssignee && !isPublicTeamEvent) {
          return false;
        }
      } else if (role === 'HR') {
        // HR cannot see private Finance reviews
        if (item.isPrivate && item.relatedRecord?.module === 'General' && item.title.includes('Tax')) {
          return false;
        }
      } else if (role === 'FINANCE') {
        // Finance cannot see private HR candidate interviews
        if (item.isPrivate && item.relatedRecord?.name?.includes('Candidate')) {
          return false;
        }
      }

      // 2. Scope filter (My Calendar vs Team Calendar)
      if (calendarScope === 'my_calendar' && role !== 'SUPER_ADMIN') {
        const isMine =
          item.organizerOrAssigneeId === currentActor.id ||
          item.participants.includes(currentActor.name);
        if (!isMine && item.type !== 'Team Meeting') {
          return false;
        }
      }

      // 3. Search Query
      if (filterState.searchQuery.trim()) {
        const q = filterState.searchQuery.toLowerCase().trim();
        const matchesTitle = item.title.toLowerCase().includes(q);
        const matchesDesc = (item.description || '').toLowerCase().includes(q);
        const matchesLocation = (item.locationOrPlatform || '').toLowerCase().includes(q);
        const matchesEntity = (item.relatedRecord?.name || '').toLowerCase().includes(q);
        const matchesParticipants = item.participants.some((p) => p.toLowerCase().includes(q));

        if (!matchesTitle && !matchesDesc && !matchesLocation && !matchesEntity && !matchesParticipants) {
          return false;
        }
      }

      // 4. Event Type Filter
      if (filterState.selectedEventType !== 'All' && item.type !== filterState.selectedEventType) {
        return false;
      }

      // 5. Staff / Employee Filter
      if (filterState.selectedEmployeeId !== 'All') {
        const emp = employees.find((e) => e.id === filterState.selectedEmployeeId);
        const matchesEmp =
          item.organizerOrAssigneeId === filterState.selectedEmployeeId ||
          (emp && item.participants.includes(emp.fullName));
        if (!matchesEmp) return false;
      }

      // 6. Linked Module Filter
      if (filterState.selectedModule !== 'All') {
        if (item.relatedRecord?.module !== filterState.selectedModule) return false;
      }

      return true;
    });
  }, [unifiedItems, role, currentActor, calendarScope, filterState, employees]);

  // Modal Handlers
  const handleOpenScheduleModal = (date?: string, time?: string) => {
    setModalDefaultDate(date || selectedDate);
    setModalDefaultTime(time || '02:00 PM');
    setEventToEdit(null);
    setIsScheduleModalOpen(true);
  };

  const handleOpenEditModal = (event: CalendarEvent) => {
    setSelectedItemDetails(null);
    setEventToEdit(event);
    setIsScheduleModalOpen(true);
  };

  const handleItemClick = (item: UnifiedCalendarItem) => {
    setSelectedItemDetails(item);
  };

  return (
    <PageContainer>
      <div className="space-y-6">
        {/* Module Header & Period Controls */}
        <CalendarHeader
          currentPeriodLabel={currentPeriodLabel}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          calendarScope={calendarScope}
          onCalendarScopeChange={setCalendarScope}
          onPrevPeriod={handlePrevPeriod}
          onNextPeriod={handleNextPeriod}
          onToday={handleToday}
          onOpenScheduleModal={() => handleOpenScheduleModal()}
          canViewTeamCalendar={canViewTeamCalendar}
        />

        {/* Data-Driven Operational KPI Metrics */}
        <CalendarKpiCards
          kpis={kpis}
          onFilterClick={handleKpiFilterClick}
        />

        {/* Search & Event Filters */}
        <CalendarFilters
          filterState={filterState}
          onFilterChange={(updates) => setFilterState((prev) => ({ ...prev, ...updates }))}
          onResetFilters={resetFilters}
          employees={employees}
          teams={teams}
        />

        {/* Main View Render */}
        {calendarScope === 'team_calendar' ? (
          <TeamCalendarPanel
            items={displayedItems}
            employees={employees}
            teams={teams}
            onSelectEmployee={(empId) => {
              setCalendarScope('my_calendar');
              setFilterState((prev) => ({ ...prev, selectedEmployeeId: empId }));
            }}
            onOpenScheduleForEmployee={(empId) => {
              handleOpenScheduleModal();
            }}
            onItemClick={handleItemClick}
          />
        ) : (
          <>
            {viewMode === 'month' && (
              <CalendarMonthView
                year={currentYear}
                monthIndex={currentMonthIndex}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                items={displayedItems}
                onItemClick={handleItemClick}
                onQuickScheduleDate={(dt) => handleOpenScheduleModal(dt)}
              />
            )}

            {viewMode === 'week' && (
              <CalendarWeekView
                weekDates={weekDates}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                items={displayedItems}
                onItemClick={handleItemClick}
                onTimeSlotClick={(dt, tm) => handleOpenScheduleModal(dt, tm)}
              />
            )}

            {viewMode === 'agenda' && (
              <CalendarAgendaView
                items={displayedItems}
                onItemClick={handleItemClick}
                onCompleteItem={completeCalendarItem}
                onOpenScheduleModal={() => handleOpenScheduleModal()}
              />
            )}
          </>
        )}
      </div>

      {/* Schedule / Edit Modal */}
      <EventFormModal
        isOpen={isScheduleModalOpen}
        onClose={() => {
          setIsScheduleModalOpen(false);
          setEventToEdit(null);
          setModalDefaultDate(undefined);
          setModalDefaultTime(undefined);
        }}
        eventToEdit={eventToEdit}
        defaultDate={modalDefaultDate}
        defaultTime={modalDefaultTime}
      />

      {/* Event Details Modal */}
      <EventDetailsModal
        isOpen={!!selectedItemDetails}
        onClose={() => setSelectedItemDetails(null)}
        item={selectedItemDetails}
        onOpenEdit={handleOpenEditModal}
      />
    </PageContainer>
  );
}
