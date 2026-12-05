/**
 * EmptyState — shown in an editor leaf with no open tabs. A minimalist
 * landing: a grayscale brand mark over the primary "create" gestures —
 * rules (all types), API requests (all four protocols), variables
 * (all scopes), and workflows — each family expanding into its own
 * kinds from a dropdown — plus the import hub. Icons mirror the
 * matching sidebar tool windows so the actions read as shortcuts into
 * those surfaces.
 *
 * A gesture that makes something is drawn only where the person may
 * make it; one that opens a page (workspace variables, the vault) stays.
 */

import {
  FolderAddOutlined,
  ImportOutlined,
  RightOutlined,
  SisternodeOutlined,
  SwapOutlined,
  ToolOutlined,
} from '@ant-design/icons';
import { hostAssets } from '@openheaders/core/assets';
import { ApiRequestsIcon, RequestRulesIcon, VariablesIcon } from '@openheaders/ui/shared/icons';
import { usePopoverViewportFit } from '@openheaders/ui/shared/popover';
import { Dropdown, type MenuProps, Tooltip, Typography, theme } from 'antd';
import type React from 'react';
import { forwardRef, useState } from 'react';
import { type Translate, useT } from '@openheaders/ui/context/LocaleContext';
import type { CreateOffers } from '../../offers/create-offers';
import { type RequestKind, buildRequestKindMenuItems } from '../../request-kind-menu';
import { buildRuleTypeMenuItemsWithTemplates, templatesBadge } from '../../rule-type-menu';
import { useSettingValue } from '../../settings/hooks';
import CappedMenuPopup from '../shared/CappedMenuPopup';
import { scopeBadge } from '../shared/scope-colors';

const { Text } = Typography;

/** Variable scopes a user can create from scratch here. Collection
 *  variables are excluded — they only exist inside a collection, so the
 *  menu offers them as a disabled, explained entry instead. */
export type VariableCreateScope = 'environment' | 'workspace' | 'live' | 'vault';

interface EmptyStateProps {
  /** What the person may make in the shown workspace. */
  createOffers: CreateOffers;
  /** Whether a request of the kind may be started with no place named. */
  offersRequestKind: (kind: RequestKind) => boolean;
  onCreateRule: (type: string) => void;
  onCreateRuleFromTemplate: (type: string, templateKey: string) => void;
  onBrowseTemplates: () => void;
  /** Create an API request of the picked protocol — the row expands
   *  into the four kinds, same as the rules and variables rows. */
  onCreateRequest: (kind: RequestKind) => void;
  /** Adds the sample request collection — the footer row of the request menu. */
  onAddSampleCollection: () => void;
  onCreateWorkflow: () => void;
  onCreateVariable: (scope: VariableCreateScope) => void;
  /** Opens the import hub — formats are auto-detected there. */
  onImport: () => void;
  /** First-run migration offer (the migration status log S5 addendum) —
   *  present only on hosts with the migration ladder while the
   *  workspace has no data yet. */
  onMigrate?: () => void;
}

/** Variable-scope dropdown, mirroring the rule-type menu. Scope badges
 *  match the sidebar's Variables view; the collection entry is disabled
 *  with a tooltip since it can only be authored within a collection.
 *  The environment and live entries make one, so each is there only
 *  where offered; the workspace and vault entries open a page. */
function buildVariableScopeMenuItems(
  onCreateVariable: (scope: VariableCreateScope) => void,
  t: Translate,
  createOffers: CreateOffers,
): MenuProps['items'] {
  return [
    ...(createOffers.environment
      ? [
          {
            key: 'environment',
            icon: scopeBadge('environment'),
            label: t('workbench.shell.empty.varEnvironment'),
            onClick: () => onCreateVariable('environment'),
          },
        ]
      : []),
    {
      key: 'workspace',
      icon: scopeBadge('workspace'),
      label: t('workbench.shell.empty.varWorkspace'),
      onClick: () => onCreateVariable('workspace'),
    },
    ...(createOffers.liveVariable
      ? [
          {
            key: 'live',
            icon: scopeBadge('live'),
            label: t('workbench.shell.empty.varLive'),
            onClick: () => onCreateVariable('live'),
          },
        ]
      : []),
    {
      key: 'vault',
      icon: scopeBadge('vault'),
      label: t('workbench.shell.empty.varVault'),
      onClick: () => onCreateVariable('vault'),
    },
    {
      key: 'collection',
      icon: scopeBadge('collection'),
      disabled: true,
      label: (
        <Tooltip title={t('workbench.shell.empty.varCollectionTooltip')}>
          {/* pointer-events kept on so the tooltip still fires over the disabled row */}
          <span style={{ pointerEvents: 'auto' }}>{t('workbench.shell.empty.varCollection')}</span>
        </Tooltip>
      ),
    },
  ];
}

interface ActionRowProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: React.ReactNode;
  label: string;
  description: string;
  showDescription: boolean;
  hasMenu?: boolean;
}

/**
 * One create gesture. A native button so it works both standalone
 * (`onClick`) and as an Ant `Dropdown` trigger (ref + injected handlers
 * flow through `...rest`).
 */
const ActionRow = forwardRef<HTMLButtonElement, ActionRowProps>(
  ({ icon, label, description, showDescription, hasMenu, className, ...rest }, ref) => (
    // `className` is merged, not overwritten — when this row is an Ant
    // `Dropdown` trigger, Ant clones it with its own `ant-dropdown-trigger`
    // class; dropping `oh-empty-action` here would strip the flex layout.
    <button type="button" className={`oh-empty-action${className ? ` ${className}` : ''}`} ref={ref} {...rest}>
      <span className="oh-empty-action-icon">{icon}</span>
      <span className="oh-empty-action-text">
        <span className="oh-empty-action-label">{label}</span>
        {showDescription && (
          <Text type="secondary" className="oh-empty-action-desc">
            {description}
          </Text>
        )}
      </span>
      {hasMenu && <RightOutlined className="oh-empty-action-chevron" aria-hidden="true" />}
    </button>
  ),
);
ActionRow.displayName = 'ActionRow';

/** Sticky footer row of a create menu — styled like a dropdown item but
 *  rendered outside the scroller so it never scrolls away. */
const MenuFooterRow: React.FC<{ icon: React.ReactNode; label: string; onClick: () => void; testId?: string }> = ({
  icon,
  label,
  onClick,
  testId,
}) => {
  const { token } = theme.useToken();
  const [hover, setHover] = useState(false);
  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      data-testid={testId}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        width: '100%',
        border: 'none',
        cursor: 'pointer',
        textAlign: 'left',
        background: hover ? token.colorBgTextHover : 'transparent',
        borderRadius: token.borderRadiusSM,
        padding: '5px 12px',
        color: token.colorText,
        fontSize: token.fontSize,
      }}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
};

/**
 * The zero-workspace admin posture's editor landing (the
 * access-foundation epic): a server admin is signed in with NOTHING
 * granted, so the create/import gestures have no workspace to land in.
 * Names the situation and routes to the one surface the role carries —
 * the Server admin panel, where the audited self-grant lives.
 */
export const ZeroWorkspaceAdminEmptyState: React.FC<{ onOpenServerAdmin: () => void }> = ({ onOpenServerAdmin }) => {
  const t = useT();
  return (
    <div className="oh-empty-state" data-testid="zero-workspace-admin-empty">
      <img src={hostAssets.resolveUrl('images/logo-pixel.svg')} alt="" aria-hidden="true" className="oh-empty-logo" />
      <div className="oh-empty-heading-spacer" aria-hidden="true" />
      <Text type="secondary" style={{ textAlign: 'center', maxWidth: 360 }}>
        {t('workbench.shell.empty.adminNoWorkspace')}
      </Text>
      <div className="oh-empty-actions">
        <ActionRow
          icon={<ToolOutlined />}
          label={t('workbench.shell.empty.adminOpenServerAdmin')}
          data-testid="zero-workspace-admin-open-server-admin"
          description={t('workbench.shell.empty.adminOpenServerAdminDesc')}
          showDescription
          onClick={onOpenServerAdmin}
        />
      </div>
    </div>
  );
};

const EmptyState: React.FC<EmptyStateProps> = ({
  createOffers,
  offersRequestKind,
  onCreateRule,
  onCreateRuleFromTemplate,
  onBrowseTemplates,
  onCreateRequest,
  onAddSampleCollection,
  onCreateWorkflow,
  onCreateVariable,
  onImport,
  onMigrate,
}) => {
  const showHints = useSettingValue('general.showEmptyStateHints');
  const t = useT();
  // Viewport fit for the three dropdown menus — caps each menu to the room
  // below its trigger so it shrinks + scrolls internally (persistent
  // scrollbar) instead of getting clipped on short windows.
  const ruleMenuFit = usePopoverViewportFit<HTMLButtonElement>();
  const requestMenuFit = usePopoverViewportFit<HTMLButtonElement>();
  const variableMenuFit = usePopoverViewportFit<HTMLButtonElement>();
  // Controlled so the sticky "Browse all templates…" footer — which is
  // not an antd menu item — can close the dropdown when clicked.
  const [ruleMenuOpen, setRuleMenuOpen] = useState(false);
  const [requestMenuOpen, setRequestMenuOpen] = useState(false);
  return (
    <div className="oh-empty-state">
      <img src={hostAssets.resolveUrl('images/logo-pixel.svg')} alt="" aria-hidden="true" className="oh-empty-logo" />
      {/* Reserve the line the heading used to occupy so the logo keeps its
          breathing room above the actions. */}
      <div className="oh-empty-heading-spacer" aria-hidden="true" />
      <div className="oh-empty-actions">
        {createOffers.rule && (
          <Dropdown
            // Each templated rule type expands into Blank + its
            // templates — the onboarding path into a working rule (the
            // sidebar's template tree starts collapsed on a fresh
            // profile). The sticky "Browse all templates…" footer hands
            // off to the sidebar for exploration.
            menu={{ items: buildRuleTypeMenuItemsWithTemplates(onCreateRule, onCreateRuleFromTemplate, t) }}
            popupRender={(menu) => (
              <CappedMenuPopup
                menu={menu}
                maxHeight={ruleMenuFit.maxHeight}
                footer={
                  <MenuFooterRow
                    icon={templatesBadge()}
                    label={t('workbench.shell.empty.browseTemplates')}
                    onClick={() => {
                      setRuleMenuOpen(false);
                      onBrowseTemplates();
                    }}
                  />
                }
              />
            )}
            trigger={['click']}
            autoAdjustOverflow={false}
            open={ruleMenuOpen}
            onOpenChange={(open) => {
              setRuleMenuOpen(open);
              ruleMenuFit.onOpenChange(open);
            }}
          >
            <ActionRow
              ref={ruleMenuFit.triggerRef}
              icon={<RequestRulesIcon />}
              label={t('workbench.shell.empty.createRule')}
              description={t('workbench.shell.empty.createRuleDesc')}
              showDescription={showHints}
              hasMenu
            />
          </Dropdown>
        )}
        <Dropdown
          menu={{ items: buildRequestKindMenuItems(onCreateRequest, t, offersRequestKind) }}
          popupRender={(menu) => (
            <CappedMenuPopup
              menu={menu}
              maxHeight={requestMenuFit.maxHeight}
              footer={
                createOffers.sampleCollection ? (
                  <MenuFooterRow
                    icon={<FolderAddOutlined />}
                    label={t('shared.sampleCollection.add')}
                    testId="empty-add-sample-collection"
                    onClick={() => {
                      setRequestMenuOpen(false);
                      onAddSampleCollection();
                    }}
                  />
                ) : undefined
              }
            />
          )}
          trigger={['click']}
          autoAdjustOverflow={false}
          open={requestMenuOpen}
          onOpenChange={(open) => {
            setRequestMenuOpen(open);
            requestMenuFit.onOpenChange(open);
          }}
        >
          <ActionRow
            ref={requestMenuFit.triggerRef}
            icon={<ApiRequestsIcon />}
            label={t('workbench.shell.empty.createRequest')}
            description={t('workbench.shell.empty.createRequestDesc')}
            showDescription={showHints}
            hasMenu
          />
        </Dropdown>
        <Dropdown
          menu={{ items: buildVariableScopeMenuItems(onCreateVariable, t, createOffers) }}
          popupRender={(menu) => <CappedMenuPopup menu={menu} maxHeight={variableMenuFit.maxHeight} />}
          trigger={['click']}
          autoAdjustOverflow={false}
          onOpenChange={variableMenuFit.onOpenChange}
        >
          <ActionRow
            ref={variableMenuFit.triggerRef}
            icon={<VariablesIcon />}
            label={t('workbench.shell.empty.createVariable')}
            description={t('workbench.shell.empty.createVariableDesc')}
            showDescription={showHints}
            hasMenu
          />
        </Dropdown>
        {createOffers.workflow && (
          <ActionRow
            icon={<SisternodeOutlined />}
            label={t('workbench.shell.empty.createWorkflow')}
            description={t('workbench.shell.empty.createWorkflowDesc')}
            showDescription={showHints}
            onClick={onCreateWorkflow}
          />
        )}
        {createOffers.importDoor && (
          <ActionRow
            icon={<ImportOutlined />}
            label={t('workbench.shell.empty.import')}
            description={t('workbench.shell.empty.importDesc')}
            showDescription={showHints}
            onClick={onImport}
          />
        )}
        {createOffers.importDoor && onMigrate && (
          <ActionRow
            icon={<SwapOutlined />}
            label={t('workbench.shell.empty.migrate')}
            description={t('workbench.shell.empty.migrateDesc')}
            showDescription={showHints}
            onClick={onMigrate}
          />
        )}
      </div>
    </div>
  );
};

export default EmptyState;
