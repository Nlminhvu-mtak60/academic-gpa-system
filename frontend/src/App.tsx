import React from 'react';
import { RouterProvider } from 'react-router-dom';
import { router } from './router';
import { ThemeProvider } from './contexts/ThemeContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { AuthProvider } from './contexts/AuthContext';
import { ServerWakeNotice } from './components/ServerWakeNotice';

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <ServerWakeNotice />
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
};
export default App;
