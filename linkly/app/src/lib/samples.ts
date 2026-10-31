// Sample notes students can try from "New notebook". They double as test baselines:
// periodic trends (patterns on a grid) and accounting (balance and cause/effect on numbers).

export interface SampleNotes {
  id: string;
  title: string;
  subject: string;
  notes: string;
}

export const PERIODIC_TRENDS: SampleNotes = {
  id: "periodic-trends",
  title: "Periodic trends",
  subject: "Chemistry",
  notes: `Periodic Trends
The periodic table is arranged in periods (rows) and groups (columns).
Effective nuclear charge: the net positive charge from the nucleus that the outer electrons feel.
Effective nuclear charge increases across a period because protons are added while shielding stays about the same.
Shielding: inner electrons block outer electrons from the full pull of the nucleus.
Shielding increases down a group as more electron shells are added.
Atomic radius decreases across a period and increases down a group.
A stronger pull from the nucleus draws the electrons closer, so atoms get smaller across a period.
Ionization energy: the energy needed to remove an outer electron.
Ionization energy increases across a period and decreases down a group, because tightly held electrons are harder to remove.
Electronegativity: how strongly an atom attracts shared electrons in a bond.
Electronegativity increases across a period and decreases down a group.
Metallic character decreases across a period and increases down a group.
Example: sodium (Na) is a large atom with a low ionization energy, while chlorine (Cl) in the same period is smaller and more electronegative.`,
};

export const ACCOUNTING_BASICS: SampleNotes = {
  id: "accounting-basics",
  title: "Accounting basics",
  subject: "Accounting",
  notes: `Accounting Basics
The accounting equation: Assets = Liabilities + Equity.
Assets: resources the business owns, like cash, equipment and inventory.
Liabilities: what the business owes to others, like loans and accounts payable.
Equity: the owner's claim on the business after liabilities are paid.
Revenue increases equity because the business earns value for its owners.
Expenses decrease equity because they use up resources to run the business.
Double-entry bookkeeping: every transaction affects at least two accounts, so the equation always stays balanced.
Debits are recorded on the left side of an account and credits on the right side.
Example: buying equipment for $5,000 cash increases equipment and decreases cash, so total assets stay the same.
Example: taking a $10,000 bank loan increases cash (an asset) and increases loans payable (a liability).
Net income: revenue minus expenses, shown on the income statement.
Net income increases retained earnings, which is part of equity on the balance sheet.`,
};

export const SAMPLES: SampleNotes[] = [PERIODIC_TRENDS, ACCOUNTING_BASICS];
