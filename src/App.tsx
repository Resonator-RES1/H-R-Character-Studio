import { useState } from 'react';
import { PuppetWorkbench } from './puppetUi';
import type { StudioWorkbenchId } from './shell';

/**
 * Multi-domain Studio Shell entry point.
 * Hosts isolated workbenches (Character/Puppet today; Rooms/Buildings and Props next)
 * without coupling domain engines or UI panels into the top-level shell.
 */
export default function App() {
  const [activeWorkbench] = useState<StudioWorkbenchId>('PUPPET');

  if (activeWorkbench === 'PUPPET') {
    return <PuppetWorkbench />;
  }

  return null;
}
