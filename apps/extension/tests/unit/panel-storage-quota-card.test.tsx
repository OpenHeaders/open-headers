// @vitest-environment jsdom
/**
 * StorageQuotaCard — one store listed: usage-vs-quota totals with the
 * per-type breakdown when the CDP tier answered, a capability hint when
 * it didn't, and the explanatory empty state for an unreadable scope
 * (non-secure context / frame gone) instead of an error. Several
 * listed: one total, a row a store, a row opening in place to that
 * store's own figures. The clear gesture lives in the scope bar's
 * ClearSiteDataControl, parameterized by the card's checkboxes — the
 * harness below mirrors the panel's shared-state wiring.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { ClearSiteDataControl, StorageQuotaCard } from '@openheaders/ui/panel/components/storage/StorageQuotaCard';
import type { SiteDataType, StorageQuota } from '@openheaders/ui/panel/data/storage/storage-inspector-host';
import { storageStoreRoster } from '@openheaders/ui/panel/data/storage/storage-stores';
import type { StorageUsageState } from '@openheaders/ui/panel/data/storage/use-storage-usage';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

beforeEach(() => {
  // The Chromium-family posture; capability-gate tests drop these.
  registerCapability('cdpInspection', () => true);
  registerCapability('originDataClearing', () => true);
});

afterEach(() => {
  cleanup();
  unregisterCapability('cdpInspection');
  unregisterCapability('originDataClearing');
});

const [PAGE, AUTH, PAY] = storageStoreRoster([
  { frameId: 0, origin: 'https://app.openheaders.io', url: 'https://app.openheaders.io/', isMainFrame: true },
  { frameId: 4, origin: 'https://auth.openheaders.io', url: 'https://auth.openheaders.io/', isMainFrame: false },
  {
    frameId: 6,
    origin: 'https://pay.openheaders.com',
    url: 'https://pay.openheaders.com/embed',
    isMainFrame: false,
    partition: { topLevelSite: 'https://openheaders.io', crossSite: true },
  },
]);

const PAGE_QUOTA: StorageQuota = { usage: 4096, quota: 120 * 1024 * 1024 };

/** One store listed — the page's — with `quota` as what it uses;
 *  `null` is a store whose usage cannot be read. */
function makeQuota(
  overrides: Partial<StorageUsageState> = {},
  quota: StorageQuota | null = PAGE_QUOTA,
): StorageUsageState {
  return {
    stores: quota === null ? [] : [{ store: PAGE, quota }],
    counts: new Map(),
    unreadable: quota === null,
    refresh: vi.fn(),
    clearFailed: false,
    clearSucceeded: false,
    clearListed: vi.fn(),
    overrideFailedStore: null,
    setQuotaOverride: vi.fn(),
    ...overrides,
  };
}

/** The attached posture: a breakdown arrived (simulation renders). */
function makeAttachedQuota(
  overrides: Partial<StorageUsageState> = {},
  quotaOverrides: Partial<StorageQuota> = {},
): StorageUsageState {
  return makeQuota(overrides, {
    ...PAGE_QUOTA,
    breakdown: [{ storageType: 'indexeddb', usage: 4096 }],
    ...quotaOverrides,
  });
}

/** Three stores listed: the page's (attached, with a breakdown), a
 *  frame of its site, and one embedded by another site. */
function makeSeveral(overrides: Partial<StorageUsageState> = {}): StorageUsageState {
  return makeQuota({
    stores: [
      {
        store: PAGE,
        quota: {
          usage: 4_812_300,
          quota: 596_797_550_592,
          breakdown: [{ storageType: 'indexeddb', usage: 4_812_300 }],
        },
      },
      {
        store: AUTH,
        quota: {
          usage: 212_400,
          quota: 596_797_550_592,
          breakdown: [{ storageType: 'cache_storage', usage: 212_400 }],
        },
      },
      { store: PAY, quota: { usage: 1_310_900, quota: 10_738_729_140 } },
    ],
    ...overrides,
  });
}

/** The panel's wiring: the checkbox selection is shared between the
 *  scope bar's control and the card. */
// The Clear button's question is a library popover, which measures
// through a ResizeObserver; jsdom has none.
beforeAll(() => {
  class ResizeObserverStub implements ResizeObserver {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  const scope = globalThis as unknown as { ResizeObserver?: typeof ResizeObserver };
  if (typeof scope.ResizeObserver === 'undefined') {
    scope.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
  }
});

/** The scope bar's Clear button — the question's own confirming button
 *  carries the same word, so the control is found by what it is. */
function clearButton(): HTMLButtonElement {
  const button = document.querySelector<HTMLButtonElement>('button.dt-storage-clear');
  if (button === null) throw new Error('no Clear button is drawn');
  return button;
}

/** Press Clear, then answer its question with the confirming button. */
async function clearAndConfirm(): Promise<void> {
  fireEvent.click(clearButton());
  const confirm = await waitFor(() => {
    const asked = document.querySelectorAll<HTMLButtonElement>('.dt-confirm-popover .ant-btn-dangerous');
    if (asked.length === 0) throw new Error('no question is open');
    return asked[asked.length - 1];
  });
  fireEvent.click(confirm);
}

function Harness({ quota, single = true }: { quota: StorageUsageState; single?: boolean }) {
  const [excluded, setExcluded] = useState<ReadonlySet<SiteDataType>>(new Set());
  const [hovered, setHovered] = useState(false);
  const toggle = (type: SiteDataType) =>
    setExcluded((prev) => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });
  return (
    <>
      <ClearSiteDataControl usage={quota} excluded={excluded} onHoverChange={setHovered} />
      <StorageQuotaCard
        usage={quota}
        single={single}
        excluded={excluded}
        onToggleType={toggle}
        highlightTargets={hovered}
      />
    </>
  );
}

describe('StorageQuotaCard', () => {
  it('renders the usage-vs-quota totals', () => {
    render(<Harness quota={makeQuota()} />);
    expect(screen.getByText('4.1 kB used')).toBeDefined();
    expect(screen.getByText(/of 126 MB/)).toBeDefined();
  });

  it('renders per-type rows for the breakdown, dropping zero-usage types', () => {
    const quota = makeAttachedQuota(
      {},
      {
        breakdown: [
          { storageType: 'indexeddb', usage: 3072 },
          { storageType: 'cache_storage', usage: 1024 },
          { storageType: 'service_workers', usage: 0 },
        ],
      },
    );
    const { container } = render(<Harness quota={quota} />);

    // Scoped to the breakdown grid — the clear checkboxes reuse the labels.
    const rows = container.querySelector('.dt-storage-quota-rows') as HTMLElement;
    expect(rows).not.toBeNull();
    expect(within(rows).getByText('IndexedDB')).toBeDefined();
    expect(within(rows).getByText('Cache Storage')).toBeDefined();
    expect(within(rows).queryByText('Service workers')).toBeNull();
  });

  it('hints at the Debug-mode upgrade when no breakdown arrived', () => {
    render(<Harness quota={makeQuota()} />);
    expect(screen.getByText('Enable Debug mode to see the per-type breakdown.')).toBeDefined();
  });

  it('renders the secure-context empty state when the scope is unreadable', () => {
    render(<Harness quota={makeQuota({}, null)} />);
    expect(screen.getByText('Usage can’t be read')).toBeDefined();
    // The scope bar's control drops with the unreadable snapshot.
    expect(screen.queryByText('Clear everything')).toBeNull();
  });

  it('renders a loading note while the first read is in flight', () => {
    render(<Harness quota={makeQuota({ stores: null, unreadable: false })} />);
    expect(screen.getByText('Loading…')).toBeDefined();
  });

  it('asks in a small question before it clears — the press alone and Cancel clear nothing', async () => {
    const quota = makeQuota();
    render(<Harness quota={quota} />);

    fireEvent.click(clearButton());
    expect(await screen.findByText('Confirm clear?')).toBeDefined();
    expect(screen.getByText('Deletes the checked data types for the listed origins')).toBeDefined();
    expect(quota.clearListed).not.toHaveBeenCalled();
    // The button keeps its word: nothing is armed on it.
    expect(clearButton().textContent).toBe('Clear everything');

    fireEvent.click(screen.getByText('Cancel'));
    expect(quota.clearListed).not.toHaveBeenCalled();

    await clearAndConfirm();
    expect(quota.clearListed).toHaveBeenCalledTimes(1);
    // Default all-on selection ⇒ types absent (the everything clear).
    expect(quota.clearListed).toHaveBeenCalledWith(undefined);
  });

  it('renders the six type checkboxes all-on and narrows the clear to the checked subset', async () => {
    const quota = makeQuota();
    render(<Harness quota={quota} />);

    for (const label of [
      'Cookies',
      'Local storage',
      'Session storage',
      'IndexedDB',
      'Cache Storage',
      'Service workers',
    ]) {
      expect((screen.getByLabelText(label) as HTMLInputElement).checked).toBe(true);
    }

    fireEvent.click(screen.getByLabelText('Cookies'));
    fireEvent.click(screen.getByLabelText('Service workers'));
    await clearAndConfirm();
    expect(quota.clearListed).toHaveBeenCalledWith(['localStorage', 'sessionStorage', 'indexedDB', 'cacheStorage']);
  });

  it('disables the clear gesture when every type is unchecked', () => {
    const quota = makeQuota();
    render(<Harness quota={quota} />);

    for (const label of [
      'Cookies',
      'Local storage',
      'Session storage',
      'IndexedDB',
      'Cache Storage',
      'Service workers',
    ]) {
      fireEvent.click(screen.getByLabelText(label));
    }
    expect(clearButton().disabled).toBe(true);
    fireEvent.click(clearButton());
    // Nothing is asked of a button that cannot be pressed.
    expect(document.querySelector('.dt-confirm-popover')).toBeNull();
    expect(quota.clearListed).not.toHaveBeenCalled();
  });

  it('notes a failed clear', () => {
    render(<Harness quota={makeQuota({ clearFailed: true })} />);
    expect(screen.getByText('clear failed')).toBeDefined();
  });

  it('notes a successful clear — the one clear without vanishing rows', () => {
    render(<Harness quota={makeQuota({ clearSucceeded: true })} />);
    expect(screen.getByText('✓ cleared')).toBeDefined();
  });

  it('hovering Clear everything lights up exactly the checked (covered) type rows', () => {
    render(<Harness quota={makeQuota()} />);

    fireEvent.click(screen.getByLabelText('Cookies'));
    const button = screen.getByText('Clear everything');
    fireEvent.mouseEnter(button);
    expect(screen.getByLabelText('IndexedDB').closest('label')?.className).toContain('--targeted');
    expect(screen.getByLabelText('Cookies').closest('label')?.className).not.toContain('--targeted');

    fireEvent.mouseLeave(button);
    expect(screen.getByLabelText('IndexedDB').closest('label')?.className).not.toContain('--targeted');
  });

  it('drops the Debug-mode hint on hosts without CDP capability', () => {
    unregisterCapability('cdpInspection');
    render(<Harness quota={makeQuota()} />);
    expect(screen.queryByText('Enable Debug mode to see the per-type breakdown.')).toBeNull();
  });

  it('hides the clear gesture on hosts without origin-clearing capability', () => {
    unregisterCapability('originDataClearing');
    render(<Harness quota={makeQuota()} />);
    expect(screen.queryByText('Clear everything')).toBeNull();
    expect(screen.queryByLabelText('Cookies')).toBeNull();
  });

  it('renders the simulation control only while the breakdown is present (attached)', () => {
    render(<Harness quota={makeQuota()} />);
    expect(screen.queryByLabelText('Simulate custom quota')).toBeNull();
    cleanup();

    render(<Harness quota={makeAttachedQuota()} />);
    expect(screen.getByLabelText('Simulate custom quota')).toBeDefined();
  });

  it('commits an MB value on Enter (decimal MB, like the usage figures)', () => {
    const quota = makeAttachedQuota();
    render(<Harness quota={quota} />);

    const input = screen.getByLabelText('Simulate custom quota');
    fireEvent.change(input, { target: { value: '20' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(quota.setQuotaOverride).toHaveBeenCalledWith(PAGE, 20_000_000);
  });

  it('commits via Save and abandons the pending edit via Cancel', () => {
    const quota = makeAttachedQuota();
    render(<Harness quota={quota} />);

    const input = screen.getByLabelText('Simulate custom quota') as HTMLInputElement;
    // Buttons appear only with a pending edit.
    expect(screen.queryByText('Save')).toBeNull();
    fireEvent.change(input, { target: { value: '20' } });
    fireEvent.click(screen.getByText('Cancel'));
    expect(input.value).toBe('');
    expect(quota.setQuotaOverride).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: '20' } });
    fireEvent.click(screen.getByText('Save'));
    expect(quota.setQuotaOverride).toHaveBeenCalledWith(PAGE, 20_000_000);
    expect(input.value).toBe('');
  });

  it('clears the simulation via Reset', () => {
    const quota = makeAttachedQuota({}, { overrideActive: true });
    render(<Harness quota={quota} />);

    fireEvent.click(screen.getByText('Reset'));
    expect(quota.setQuotaOverride).toHaveBeenCalledTimes(1);
    expect(quota.setQuotaOverride).toHaveBeenLastCalledWith(PAGE, null);
  });

  it('shows Reset only while an override is active', () => {
    render(<Harness quota={makeAttachedQuota()} />);
    expect(screen.queryByText('Reset')).toBeNull();
  });

  it('rejects malformed and out-of-range MB values without committing', () => {
    const quota = makeAttachedQuota();
    render(<Harness quota={quota} />);

    // 120 MiB real quota ⇒ a 125 MB decimal ceiling.
    const input = screen.getByLabelText('Simulate custom quota');
    fireEvent.change(input, { target: { value: '-5' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(quota.setQuotaOverride).not.toHaveBeenCalled();
    expect(screen.getByText('enter 0–125 MB')).toBeDefined();

    fireEvent.change(input, { target: { value: '200' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(quota.setQuotaOverride).not.toHaveBeenCalled();
    expect(screen.getByText('enter 0–125 MB')).toBeDefined();
  });

  it('notes a failed simulation', () => {
    render(<Harness quota={makeAttachedQuota({ overrideFailedStore: PAGE.key })} />);
    expect(screen.getByText('simulation failed')).toBeDefined();
  });

  describe('several stores listed', () => {
    it('renders one total, then a row a store with its origin, its mark and what it uses', () => {
      const { container } = render(<Harness quota={makeSeveral()} single={false} />);

      expect(screen.getByText('6.3 MB used')).toBeDefined();
      expect(screen.getByText('by 3 origins')).toBeDefined();
      const rows = [...container.querySelectorAll('.dt-storage-quota-store-row')];
      expect(rows.map((row) => row.querySelector('.dt-storage-origin-name')?.textContent)).toEqual([
        'https://app.openheaders.io',
        'https://auth.openheaders.io',
        'https://pay.openheaders.com',
      ]);
      expect(rows.map((row) => row.querySelector('.dt-storage-quota-row-size')?.textContent)).toEqual([
        '4.8 MB',
        '212 kB',
        '1.3 MB',
      ]);
      expect(rows.map((row) => row.querySelector('.dt-storage-partition-chip')?.textContent ?? '-')).toEqual([
        '-',
        '-',
        'partitioned',
      ]);
      // The page's share of the total, as its bar.
      const share = rows[0].querySelector('.dt-storage-quota-bar-fill') as HTMLElement;
      expect(Number.parseFloat(share.style.width)).toBeCloseTo(75.97, 1);
    });

    it('starts with the page’s row open, and opens another in place without closing it', () => {
      const { container } = render(<Harness quota={makeSeveral()} single={false} />);
      const rows = [...container.querySelectorAll('.dt-storage-quota-store-row')];
      expect(rows.map((row) => row.getAttribute('aria-expanded'))).toEqual(['true', 'false', 'false']);
      // The page's own breakdown, and nothing of the closed rows.
      expect(container.querySelectorAll('.dt-storage-quota-store-detail')).toHaveLength(1);
      expect(
        within(container.querySelector('.dt-storage-quota-rows') as HTMLElement).getByText('IndexedDB'),
      ).toBeDefined();

      fireEvent.click(rows[1]);
      expect(rows.map((row) => row.getAttribute('aria-expanded'))).toEqual(['true', 'true', 'false']);
      expect(container.querySelectorAll('.dt-storage-quota-store-detail')).toHaveLength(2);

      fireEvent.click(rows[0]);
      expect(rows.map((row) => row.getAttribute('aria-expanded'))).toEqual(['false', 'true', 'false']);
    });

    it('sends a simulated quota to the store of the row it was typed in', () => {
      const quota = makeSeveral();
      const { container } = render(<Harness quota={quota} single={false} />);
      fireEvent.click(container.querySelectorAll('.dt-storage-quota-store-row')[1]);

      const inputs = screen.getAllByLabelText('Simulate custom quota');
      expect(inputs).toHaveLength(2);
      fireEvent.change(inputs[1], { target: { value: '20' } });
      fireEvent.keyDown(inputs[1], { key: 'Enter' });
      expect(quota.setQuotaOverride).toHaveBeenCalledWith(AUTH, 20_000_000);
    });

    it('notes a failed simulation under its own store alone', () => {
      const { container } = render(<Harness quota={makeSeveral({ overrideFailedStore: AUTH.key })} single={false} />);
      fireEvent.click(container.querySelectorAll('.dt-storage-quota-store-row')[1]);
      const details = container.querySelectorAll('.dt-storage-quota-store-detail');
      expect(within(details[0] as HTMLElement).queryByText('simulation failed')).toBeNull();
      expect(within(details[1] as HTMLElement).getByText('simulation failed')).toBeDefined();
    });

    it('says a partitioned store has no breakdown and no simulation, in place of the Debug-mode hint', () => {
      const { container } = render(<Harness quota={makeSeveral()} single={false} />);
      fireEvent.click(container.querySelectorAll('.dt-storage-quota-store-row')[2]);

      const detail = container.querySelectorAll('.dt-storage-quota-store-detail')[1] as HTMLElement;
      expect(
        within(detail).getByText('The browser gives no breakdown and no simulated quota for partitioned storage.'),
      ).toBeDefined();
      expect(within(detail).queryByText('Enable Debug mode to see the per-type breakdown.')).toBeNull();
      expect(within(detail).queryByLabelText('Simulate custom quota')).toBeNull();
    });

    it('clears what is listed with the one gesture, the type checkboxes shown once', async () => {
      const quota = makeSeveral();
      render(<Harness quota={quota} single={false} />);

      expect(screen.getAllByLabelText('Cookies')).toHaveLength(1);
      fireEvent.click(screen.getByLabelText('Cookies'));
      await clearAndConfirm();
      expect(quota.clearListed).toHaveBeenCalledWith([
        'localStorage',
        'sessionStorage',
        'indexedDB',
        'cacheStorage',
        'serviceWorkers',
      ]);
    });

    it('shows the list, not the empty state, when one of several stores cannot be read', () => {
      const several = makeSeveral();
      const { container } = render(
        <Harness quota={makeSeveral({ stores: several.stores?.slice(0, 1) ?? [] })} single={false} />,
      );
      expect(container.querySelectorAll('.dt-storage-quota-store-row')).toHaveLength(1);
      expect(screen.getByText('by 1 origin')).toBeDefined();
    });
  });
});
