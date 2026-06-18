export type DashboardNavIcon =
  | "inbox"
  | "megaphone"
  | "settings"
  | "creditCard"
  | "users";

export type DashboardNavLink = {
  href: string;
  label: string;
  icon: DashboardNavIcon;
};

export type DashboardUser = {
  name?: string | null;
  email?: string | null;
  image?: string | null;
  avatarUrl?: string | null;
};
