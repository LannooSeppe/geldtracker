type Account = { id: string; name: string };

// Older accounts can share a name. Use the same identifier in the picker and in management.
export function accountCaption(account: Account, accounts: Account[]) {
  const name = account.name.trim().toLowerCase();
  const duplicate = accounts.some((other) =>
    other.id !== account.id && other.name.trim().toLowerCase() === name
  );
  return duplicate ? account.name + " · " + account.id.slice(-6) : account.name;
}
