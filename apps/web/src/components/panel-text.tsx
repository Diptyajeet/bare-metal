import { ViewTransition, type ReactNode } from 'react';

export function PanelText({ id, children }: { id: string; children: ReactNode }) {
  return <ViewTransition key={id} default="panel-text"><div>{children}</div></ViewTransition>;
}
