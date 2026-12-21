/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { OSProvider } from './context/OSContext';
import { DesktopEnvironment } from './components/Desktop/DesktopEnvironment';

export default function App() {
  return (
    <OSProvider>
      <DesktopEnvironment />
    </OSProvider>
  );
}
