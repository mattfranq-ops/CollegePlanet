import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SavedRoles from "@/components/savedRoles";
import { FLASH_MS, PEEK_MS } from "@/components/progressTracker";
import type { CareerRole, SavedRole } from "@/types/roadmap";

const roles: CareerRole[] = [{ id: "data-analyst", title: "Data Analyst", field: "Data", medianPay: 83640, requiredDegree: "Bachelor's" }];
const saved: SavedRole = { roleId: "data-analyst", roleTitle: "Data Analyst", targetTerm: "Fall 2030", note: "", createdAt: "", updatedAt: "" };

/** The server echoes back whatever list the request implies. */
function mockServer(ok = true) {
  let checked: string[] = ["course:stat-200"];
  global.fetch = jest.fn(async (_url: string, init?: RequestInit) => {
    const { itemId, checked: isChecked } = JSON.parse(String(init?.body));
    if (!ok) return { ok: false, status: 503, json: async () => ({ ok: false, error: "We couldn't reach the database. Try again in a moment." }) };
    checked = isChecked ? [...checked.filter((i) => i !== itemId), itemId] : checked.filter((i) => i !== itemId);
    return { ok: true, status: 200, json: async () => ({ ok: true, progress: { roleId: "data-analyst", checkedItems: checked, updatedAt: "2030-01-01T00:00:00Z" } }) };
  }) as jest.Mock;
}

function setup() {
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  render(
    <SavedRoles
      roles={roles}
      initialSavedRoles={[saved]}
      initialProgress={{ "data-analyst": { roleId: "data-analyst", checkedItems: ["course:stat-200"], updatedAt: null } }}
    />,
  );
  const tracker = screen.getByTestId("progress-tracker");
  const tab = screen.getByRole("button", { name: /^Progress/ });
  return { user, tracker, tab };
}

const bar = () => screen.getByRole("progressbar", { hidden: true });

beforeEach(() => {
  jest.useFakeTimers();
  try {
    window.localStorage.clear();
  } catch {
    /* ignore */
  }
  mockServer();
});
afterEach(() => {
  jest.useRealTimers();
});

describe("Progress tracker: the tab and drop-down box", () => {
  it("shows a permanent tab with the percent, and the box starts closed", () => {
    const { tab } = setup();
    expect(tab).toHaveTextContent("Progress12%");
    expect(tab).toHaveAttribute("aria-expanded", "false");
  });

  it("drops down on hover and goes back up when the mouse leaves", async () => {
    const { user, tracker, tab } = setup();
    await user.hover(tab);
    expect(tab).toHaveAttribute("aria-expanded", "true");
    expect(within(tracker).getByText("Optional")).toBeInTheDocument();
    await user.unhover(tracker);
    act(() => jest.advanceTimersByTime(300));
    expect(tab).toHaveAttribute("aria-expanded", "false");
  });

  it("stays down while pinned and goes up after unpinning", async () => {
    const { user, tracker, tab } = setup();
    await user.hover(tab);
    await user.click(within(tracker).getByRole("button", { name: "Pin progress box open" }));
    await user.unhover(tracker);
    act(() => jest.advanceTimersByTime(1000));
    expect(tab).toHaveAttribute("aria-expanded", "true");

    await user.hover(tab);
    await user.click(within(tracker).getByRole("button", { name: "Unpin progress box" }));
    await user.unhover(tracker);
    act(() => jest.advanceTimersByTime(300));
    // Focus is still on the pin button after the click; move it away like a real user would.
    act(() => (document.activeElement as HTMLElement).blur());
    expect(tab).toHaveAttribute("aria-expanded", "false");
  });
});

describe("Progress tracker: checkboxes", () => {
  it("gives every roadmap item a checkbox, required and optional", () => {
    setup();
    for (const name of ["STAT 200: Intro to Statistics", "Power BI Data Analyst (PL-300)", "Analytics internship", "Join Data Science Club"]) {
      expect(screen.getByRole("checkbox", { name: `${name} (Data Analyst)` })).toBeInTheDocument();
    }
  });

  it("checking an item saves it, drops the box for a moment and flashes the bar green", async () => {
    const { user, tab } = setup();
    await user.click(screen.getByRole("checkbox", { name: "Power BI Data Analyst (PL-300) (Data Analyst)" }));

    expect(global.fetch).toHaveBeenCalledWith(
      "/api/progress/data-analyst",
      expect.objectContaining({ method: "PUT", body: JSON.stringify({ itemId: "cert:pl300", checked: true }) }),
    );
    expect(tab).toHaveAttribute("aria-expanded", "true");
    expect(bar()).toHaveClass("flash-progress");
    expect(bar()).toHaveAttribute("aria-valuenow", "25");

    act(() => jest.advanceTimersByTime(FLASH_MS));
    expect(bar()).not.toHaveClass("flash-progress");
    act(() => jest.advanceTimersByTime(PEEK_MS - FLASH_MS));
    expect(tab).toHaveAttribute("aria-expanded", "false");
  });

  it("unchecking flashes the bar red", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("checkbox", { name: "STAT 200: Intro to Statistics (Data Analyst)" }));
    expect(bar()).toHaveClass("flash-regress");
    expect(bar()).toHaveAttribute("aria-valuenow", "0");
  });

  it("crosses out an optional item when the student commits to it", async () => {
    const { user, tracker, tab } = setup();
    await user.hover(tab);
    const optional = within(tracker).getByRole("checkbox", { name: "Commit to Join Women in Data" });
    await user.click(optional);
    expect(optional.closest("li")).toHaveClass("committed");
    expect(within(optional.closest("li")!).getByText("Join Women in Data").tagName).toBe("S");
    expect(within(tracker).getByText("1 of 5 committed")).toBeInTheDocument();
    // The same item is checked in the roadmap list too.
    expect(screen.getByRole("checkbox", { name: "Join Women in Data (Data Analyst)" })).toBeChecked();
  });

  it("undoes the checkmark and shows an error when saving fails", async () => {
    mockServer(false);
    const { user } = setup();
    const box = screen.getByRole("checkbox", { name: "Analytics internship (Data Analyst)" });
    await user.click(box);
    expect(await screen.findByRole("alert")).toHaveTextContent("We couldn't reach the database.");
    expect(box).not.toBeChecked();
  });
});
