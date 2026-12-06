import { PlusOutlined } from '@ant-design/icons';
import { Button, Tooltip } from 'antd';
import type React from 'react';

interface CreateButtonProps {
  label: string;
  /** With its words beside the plus, or the plus alone with the words in a tooltip. */
  worded: boolean;
  onClick: () => void;
}

/** The side action of a row of the home: make a new one, in the workspace. */
const CreateButton: React.FC<CreateButtonProps> = ({ label, worded, onClick }) =>
  worded ? (
    <Button size="small" className="oh-home-create" icon={<PlusOutlined />} onClick={onClick}>
      {label}
    </Button>
  ) : (
    <Tooltip title={label}>
      <Button size="small" className="oh-home-create" icon={<PlusOutlined />} aria-label={label} onClick={onClick} />
    </Tooltip>
  );

export default CreateButton;
