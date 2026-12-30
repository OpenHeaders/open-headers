// @vitest-environment jsdom
/**
 * A gRPC request's Settings tab opened for its TLS & trust group — the
 * landing of the lock's "TLS & trust settings" link. Pins:
 *   - the group is brought into view and marked as brought to, in the
 *     theme's orange, and the caller is told once;
 *   - a group the person had folded is unfolded first, then brought
 *     into view and marked;
 *   - a tab opened any other way brings nothing into view and marks
 *     nothing.
 */

import '../../helpers/resize-observer';

import { buildEmptyGrpcRequest } from '@openheaders/core/utils';
import { draftFromGrpcRequest } from '@openheaders/ui/workbench/components/grpc-request-editor/draft';
import GrpcSettingsTab from '@openheaders/ui/workbench/components/grpc-request-editor/GrpcSettingsTab';
import { EditingScopeWorkspaceProvider } from '@openheaders/ui/workbench/hooks/EditingScopeWorkspaceContext';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockUseTrustedRoots, mockUseDeviceTrust } = vi.hoisted(() => ({
  mockUseTrustedRoots: vi.fn(() => []),
  mockUseDeviceTrust: vi.fn(() => ({ certificates: [], ready: true })),
}));

vi.mock('@openheaders/ui/shared/device-trust', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@openheaders/ui/shared/device-trust')>()),
  useDeviceTrust: () => mockUseDeviceTrust(),
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useTrustedRoots', () => ({
  useTrustedRoots: mockUseTrustedRoots,
}));

const scrollIntoView = vi.fn();
const animate = vi.fn();
const onTlsRevealed = vi.fn();

beforeEach(() => {
  // This page draws no layout and runs no animation: both are stood in for, and read.
  HTMLElement.prototype.scrollIntoView = scrollIntoView;
  HTMLElement.prototype.animate = animate;
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const DRAFT = draftFromGrpcRequest({
  ...buildEmptyGrpcRequest({
    uid: 'grpc5001',
    path: 'requests/greeter-col00001/say-hello-grpc5001',
    name: 'Say hello',
  }),
  url: 'grpc.openheaders.io:443',
});

const tab = (tlsRevealed: boolean) => (
  <EditingScopeWorkspaceProvider workspaceId="ws-1">
    <GrpcSettingsTab
      draft={DRAFT}
      setDraft={() => undefined}
      place={{ own: undefined, pick: () => undefined }}
      sendInvalidMessage={false}
      onSendInvalidMessageChange={() => undefined}
      tlsRevealed={tlsRevealed}
      onTlsRevealed={onTlsRevealed}
    />
  </EditingScopeWorkspaceProvider>
);

const group = (): HTMLElement => screen.getByRole('button', { name: 'TLS & trust' });

describe("a gRPC request's Settings tab opened for TLS & trust", () => {
  it('brings the group into view, marks it in the theme’s orange, and tells its caller once', async () => {
    render(tab(true));

    await waitFor(() => expect(onTlsRevealed).toHaveBeenCalledTimes(1));
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(animate).toHaveBeenCalledTimes(1);
    const marked = animate.mock.contexts[0] as HTMLElement;
    expect(marked.contains(group())).toBe(true);
    expect(scrollIntoView.mock.contexts[0]).toBe(marked);
    const [frames] = animate.mock.calls[0] as [Keyframe[]];
    expect(frames[0]?.outlineColor).toBe('#f5722d');
  });

  it('unfolds a group the person had folded, then brings it into view and marks it', async () => {
    const { rerender } = render(tab(false));
    fireEvent.click(group());
    expect(group().getAttribute('aria-expanded')).toBe('false');

    rerender(tab(true));

    await waitFor(() => expect(onTlsRevealed).toHaveBeenCalledTimes(1));
    expect(group().getAttribute('aria-expanded')).toBe('true');
    expect(animate).toHaveBeenCalledTimes(1);
  });

  it('brings nothing into view and marks nothing where the tab was opened another way', () => {
    render(tab(false));

    expect(group().getAttribute('aria-expanded')).toBe('true');
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(animate).not.toHaveBeenCalled();
    expect(onTlsRevealed).not.toHaveBeenCalled();
  });
});
