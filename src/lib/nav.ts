import {
  Home,
  Target,
  Dumbbell,
  Footprints,
  Apple,
  Clapperboard,
  Calendar,
  BarChart3,
  Award,
  Sparkles,
  KeyRound,
  Users,
  UserCircle,
  Settings,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const NAV_SECTIONS: { title: string; items: NavItem[] }[] = [
  {
    title: "Train",
    items: [
      { href: "/home", label: "Home", icon: Home },
      { href: "/training", label: "Training", icon: Target },
      { href: "/weight-room", label: "Weight Room", icon: Dumbbell },
      { href: "/running", label: "Running", icon: Footprints },
      { href: "/nutrition", label: "Nutrition", icon: Apple },
      { href: "/film-study", label: "Film Study", icon: Clapperboard },
      { href: "/schedule", label: "Schedule", icon: Calendar },
    ],
  },
  {
    title: "Progress",
    items: [
      { href: "/stats", label: "Stats", icon: BarChart3 },
      { href: "/badges", label: "Badges", icon: Award },
      { href: "/motivation", label: "Motivation", icon: Sparkles },
      { href: "/secret-ingredient", label: "The Secret Ingredient", icon: KeyRound },
      { href: "/community", label: "Community", icon: Users },
    ],
  },
  {
    title: "Account",
    items: [
      { href: "/profile", label: "Profile", icon: UserCircle },
      { href: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

export const NAV_ITEMS: NavItem[] = NAV_SECTIONS.flatMap((s) => s.items);
