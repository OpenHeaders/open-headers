/**
 * Whether a dropdown, popover or dialog of the popup is open — every
 * Ant Design overlay whose own keys stay inside it.
 */
export function isPopupOverlayOpen(): boolean {
  return (
    document.querySelector(
      '.ant-popconfirm, .ant-popover:not(.ant-popover-hidden), .ant-modal-root, .ant-dropdown:not(.ant-dropdown-hidden)',
    ) !== null
  );
}
