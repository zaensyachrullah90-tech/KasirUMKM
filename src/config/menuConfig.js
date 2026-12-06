import { Store, Package, LayoutDashboard, FileSpreadsheet, Settings } from 'lucide-react';
import KasirView from '../components/KasirView';
import BarangView from '../components/BarangView';
import DashboardView from '../components/DashboardView';
import DataView from '../components/DataView';
import SettingsView from '../components/SettingsView';

export const MENU_ITEMS = [
  {
    id: 'kasir',
    label: 'Kasir',
    mobileLabel: 'Kasir',
    icon: Store,
    component: KasirView
  },
  {
    id: 'barang',
    label: 'Data Barang',
    mobileLabel: 'Barang',
    icon: Package,
    component: BarangView
  },
  {
    id: 'dashboard',
    label: 'Dashboard',
    mobileLabel: 'Dashboard',
    icon: LayoutDashboard,
    component: DashboardView
  },
  {
    id: 'data',
    label: 'Penjualan',
    mobileLabel: 'Penjualan',
    icon: FileSpreadsheet,
    component: DataView
  },
  {
    id: 'settings',
    label: 'Pengaturan',
    mobileLabel: 'Admin',
    icon: Settings,
    component: SettingsView
  }
];