import {
  RiLayoutGridLine,
  RiHome4Line,
  RiPrinterLine,
  RiMapPin2Line,
  RiBox3Line,
  RiCarLine,
  RiBuildingLine,
  RiBuilding4Line,
  RiFileList3Line,
  RiCalendarCheckLine,
  RiHistoryLine,
  RiShieldCheckLine,
  RiBankCardLine,
  RiWalletLine,
  RiCalendarLine,
  RiBellLine,
  RiSettingsLine,
  RiToolsLine,
  RiTeamLine,
  RiVipCrownLine,
  RiShieldUserLine,
  RiStackLine,
  RiExchangeLine,
  RiImageLine,
  RiStickyNoteLine,
} from 'react-icons/ri';

export const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [
      { label: 'Dashboard', icon: RiLayoutGridLine, path: '/' },
    ],
  },
  {
    label: 'Property',
    items: [
      { label: 'Properties',       icon: RiBuilding4Line, path: '/properties' },
      { label: 'Home Information', icon: RiHome4Line,     path: '/home-info'  },
      { label: 'Floors',           icon: RiStackLine,     path: '/floors'     },
      { label: 'Areas & Rooms',    icon: RiMapPin2Line,   path: '/areas'      },
      { label: 'Assets',           icon: RiBox3Line,      path: '/assets'     },
      { label: 'Fleet / Cars',     icon: RiCarLine,       path: '/cars'       },
      { label: 'Media Library',    icon: RiImageLine,     path: '/media'      },
    ],
  },
  {
    label: 'Operations',
    items: [
      { label: 'Service Companies', icon: RiBuildingLine,      path: '/companies'   },
      { label: 'Contracts',         icon: RiFileList3Line,     path: '/contracts'   },
      { label: 'Maintenance',       icon: RiCalendarCheckLine, path: '/maintenance' },
      { label: 'Employees',         icon: RiTeamLine,          path: '/employees'   },
      { label: 'Owners',            icon: RiVipCrownLine,      path: '/owners'      },
    ],
  },
  {
    label: 'Records',
    items: [
      { label: 'History',    icon: RiHistoryLine,          path: '/history'    },
      { label: 'Warranties', icon: RiShieldCheckLine,      path: '/warranties' },
      { label: 'Wallet',       icon: RiWalletLine,    path: '/wallet'        },
      { label: 'Transactions', icon: RiExchangeLine,  path: '/transactions'  },
      { label: 'Expenses',     icon: RiBankCardLine,  path: '/expenses'      },
      { label: 'Rough Expenses', icon: RiStickyNoteLine, path: '/rough-expenses' },
      { label: 'Calendar',   icon: RiCalendarLine,         path: '/calendar'   },
      { label: 'Letterhead', icon: RiPrinterLine,          path: '/letterhead' },
    ],
  },
  {
    label: 'System',
    items: [
      { label: 'Notifications', icon: RiBellLine,      path: '/notifications'           },
      { label: 'Users',         icon: RiShieldUserLine, path: '/users', adminOnly: true },
      { label: 'Settings',      icon: RiSettingsLine,  path: '/settings'                },
    ],
  },
];

export const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export const getNavLabel = (pathname) => {
  if (pathname === '/') return 'Dashboard';
  const item = ALL_NAV_ITEMS.find((i) => pathname.startsWith(i.path) && i.path !== '/');
  return item?.label ?? 'Page';
};
