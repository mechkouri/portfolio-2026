// Icons a content entry can name. The admin offers exactly this list.
import {
  AppWindow, ArrowLeftRight, BadgeCheck, Bot, BrainCircuit, ChartColumn, Cloud, CodeXml, Database, Globe, LogIn,
  Mail, Megaphone, MonitorSmartphone, Palette, PenTool, Rocket, Search, Server, ShieldCheck, ShoppingCart,
  SlidersHorizontal, Smartphone, TrendingUp, Workflow, Wrench, Zap, type LucideIcon,
} from 'lucide-react';

export const icons: Record<string, LucideIcon> = {
  AppWindow, ArrowLeftRight, BadgeCheck, Bot, BrainCircuit, ChartColumn, Cloud, CodeXml, Database, Globe, LogIn,
  Mail, Megaphone, MonitorSmartphone, Palette, PenTool, Rocket, Search, Server, ShieldCheck, ShoppingCart,
  SlidersHorizontal, Smartphone, TrendingUp, Workflow, Wrench, Zap,
};

export const iconFor = (name: string): LucideIcon => icons[name] ?? CodeXml;
