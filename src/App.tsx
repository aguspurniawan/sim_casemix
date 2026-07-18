/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { User } from './types';
import LoginScreen from './components/LoginScreen';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import DashboardScreen from './components/DashboardScreen';
import MasterDataScreen from './components/MasterDataScreen';
import RegistrasiScreen from './components/RegistrasiScreen';
import RekamMedisScreen from './components/RekamMedisScreen';
import CodingGrouperScreen from './components/CodingGrouperScreen';
import VerifikasiScreen from './components/VerifikasiScreen';
import KlaimScreen from './components/KlaimScreen';
import AnalyticsScreen from './components/AnalyticsScreen';
import UsersScreen from './components/UsersScreen';
import DatabaseScreen from './components/DatabaseScreen';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [subFilter, setSubFilter] = useState<string>('All');
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [darkMode, setDarkMode] = useState<boolean>(false);

  // Restore session from localStorage if present
  useEffect(() => {
    const cached = localStorage.getItem('sim_casemix_session');
    if (cached) {
      try {
        setUser(JSON.parse(cached));
      } catch (e) {
        console.error('Error parsing session', e);
      }
    }
  }, []);

  const handleLoginSuccess = (loggedInUser: User) => {
    setUser(loggedInUser);
    localStorage.setItem('sim_casemix_session', JSON.stringify(loggedInUser));
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('sim_casemix_session');
  };

  if (!user) {
    return <LoginScreen onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div id="sim_casemix_root" className={`min-h-screen flex bg-slate-50 text-slate-800 font-sans ${darkMode ? 'dark bg-slate-900 text-slate-100' : ''}`}>
      {/* Sidebar component with routing callbacks */}
      <Sidebar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        subFilter={subFilter} 
        setSubFilter={setSubFilter} 
      />

      {/* Main Workspace Frame */}
      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
        {/* Top Header Controls bar */}
        <Header 
          user={user} 
          onLogout={handleLogout} 
          darkMode={darkMode} 
          setDarkMode={setDarkMode} 
        />

        {/* Workspace Panes Frame */}
        <main className="flex-1 overflow-y-auto p-6 md:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'dashboard' && <DashboardScreen />}
          
          {activeTab === 'master' && <MasterDataScreen />}
          
          {activeTab === 'registrasi' && (
            <RegistrasiScreen 
              subFilter={subFilter} 
              onNavigateToCoding={(pId) => {
                setSelectedPatientId(pId);
                setActiveTab('coding');
              }}
              onNavigateToEMR={(pId) => {
                setSelectedPatientId(pId);
                setActiveTab('rekammedis');
              }}
            />
          )}

          {activeTab === 'rekammedis' && (
            <RekamMedisScreen 
              patientId={selectedPatientId || 'pat-1'} 
              onNavigateBack={() => setActiveTab('registrasi')}
              onNavigateToCoding={() => setActiveTab('coding')}
            />
          )}

          {activeTab === 'coding' && (
            <CodingGrouperScreen 
              initialPatientId={selectedPatientId} 
            />
          )}

          {activeTab === 'verifikasi' && <VerifikasiScreen />}

          {activeTab === 'klaim' && (
            <KlaimScreen 
              subFilter={subFilter} 
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsScreen 
              subFilter={subFilter} 
            />
          )}

          {activeTab === 'users' && <UsersScreen />}

          {activeTab === 'database-config' && <DatabaseScreen />}
        </main>
      </div>
    </div>
  );
}
