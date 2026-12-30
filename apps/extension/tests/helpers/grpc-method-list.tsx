/**
 * A gRPC request's target row for the suites, its method list's opening
 * held as the request's tab holds it — a press on the list opens it.
 */

import GrpcTargetRow from '@openheaders/ui/workbench/components/grpc-request-editor/GrpcTargetRow';
import type React from 'react';
import { useState } from 'react';

type TargetRowProps = React.ComponentProps<typeof GrpcTargetRow>;

export const TargetRowWithItsList: React.FC<Omit<TargetRowProps, 'listOpen' | 'onListOpenChange'>> = (props) => {
  const [open, setOpen] = useState(false);
  return <GrpcTargetRow {...props} listOpen={open} onListOpenChange={setOpen} />;
};
