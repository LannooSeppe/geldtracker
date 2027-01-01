import { Car, CreditCard, Gift, GraduationCap, House, Landmark, PiggyBank, Plane, Users, Wallet } from "lucide-react";
import { labelSwatches, type LabelColor } from "@/features/labels/label-style";
import type { AccountIconName } from "./account-settings";

const icons = {
  card: CreditCard, bank: Landmark, wallet: Wallet, piggy: PiggyBank, home: House,
  people: Users, travel: Plane, car: Car, gift: Gift, study: GraduationCap,
};

export function AccountIcon({ account, className = "size-10" }: {
  account: { type: string; icon?: AccountIconName; color?: LabelColor | null };
  className?: string;
}) {
  const Icon = !account.icon || account.icon === "auto"
    ? (account.type === "savings" ? PiggyBank : CreditCard)
    : icons[account.icon];
  const color = account.color ? labelSwatches[account.color] : undefined;
  return (
    <span aria-hidden="true" style={color ? { backgroundColor: color + "2e", boxShadow: `inset 0 0 0 1px ${color}66` } : undefined}
      className={"grid shrink-0 place-items-center rounded-xl " + className + (color ? " text-foreground" : " bg-primary/10 text-primary")}>
      <Icon className="size-1/2" />
    </span>
  );
}
