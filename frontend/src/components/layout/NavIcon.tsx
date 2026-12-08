import React from 'react';
import {
  LayoutDashboard,
  Users,
  Database,
  Briefcase,
  TrendingUp,
  UserCheck,
  CheckSquare,
  Calendar,
  CalendarCheck,
  FolderKanban,
  MessageSquare,
  BarChart3,
  ShieldAlert,
  Contact,
  FileText,
  FileSpreadsheet,
  CreditCard,
  Receipt,
  FileCheck,
  Key,
  Settings,
  Activity,
  History,
  HelpCircle,
  DollarSign,
  Mail,
  LucideProps,
} from 'lucide-react';

interface NavIconProps extends LucideProps {
  name: string;
}

export function NavIcon({ name, ...props }: NavIconProps) {
  switch (name) {
    case 'LayoutDashboard':
      return <LayoutDashboard {...props} />;
    case 'Users':
      return <Users {...props} />;
    case 'Database':
      return <Database {...props} />;
    case 'Briefcase':
      return <Briefcase {...props} />;
    case 'TrendingUp':
      return <TrendingUp {...props} />;
    case 'UserCheck':
      return <UserCheck {...props} />;
    case 'CheckSquare':
      return <CheckSquare {...props} />;
    case 'Calendar':
      return <Calendar {...props} />;
    case 'FolderKanban':
      return <FolderKanban {...props} />;
    case 'MessageSquare':
      return <MessageSquare {...props} />;
    case 'BarChart3':
      return <BarChart3 {...props} />;
    case 'ShieldAlert':
      return <ShieldAlert {...props} />;
    case 'Contact':
      return <Contact {...props} />;
    case 'FileText':
      return <FileText {...props} />;
    case 'FileSpreadsheet':
      return <FileSpreadsheet {...props} />;
    case 'CreditCard':
      return <CreditCard {...props} />;
    case 'Receipt':
      return <Receipt {...props} />;
    case 'FileCheck':
      return <FileCheck {...props} />;
    case 'Key':
      return <Key {...props} />;
    case 'Settings':
      return <Settings {...props} />;
    case 'Activity':
      return <Activity {...props} />;
    case 'History':
      return <History {...props} />;
    case 'DollarSign':
      return <DollarSign {...props} />;
    case 'CalendarCheck':
      return <CalendarCheck {...props} />;
    case 'Mail':
      return <Mail {...props} />;
    default:
      return <HelpCircle {...props} />;
  }
}
