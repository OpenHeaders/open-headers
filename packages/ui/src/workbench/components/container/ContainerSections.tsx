/**
 * ContainerSections — a container editor's row of sections over the
 * body of the one shown. One tab per container, its concerns as
 * sections: the request container's row, the rule collection's and the
 * template collection's.
 */

import { Tabs } from 'antd';
import type React from 'react';

export interface ContainerSectionItem<S extends string> {
  key: S;
  label: React.ReactNode;
}

interface ContainerSectionsProps<S extends string> {
  items: ContainerSectionItem<S>[];
  active: S;
  onChange: (section: S) => void;
  /** The shown section's body. */
  children: React.ReactNode;
}

export function ContainerSections<S extends string>({
  items,
  active,
  onChange,
  children,
}: ContainerSectionsProps<S>): React.ReactElement {
  return (
    <>
      <div style={{ padding: '8px 16px 0' }}>
        <Tabs
          size="small"
          activeKey={active}
          onChange={(key) => {
            const picked = items.find((item) => item.key === key);
            if (picked !== undefined) onChange(picked.key);
          }}
          items={items}
          className="rules-request-tabs"
          tabBarStyle={{ marginBottom: 0 }}
          data-testid="oh-container-sections"
        />
      </div>
      <div style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>{children}</div>
    </>
  );
}
