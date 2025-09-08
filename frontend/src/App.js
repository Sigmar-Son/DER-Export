import { useEffect, useState } from "react";
import "./App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import axios from "axios";
import DiceRoller from "./components/DiceRoller";
import DMSessionManager from "./components/DMSessionManager";
import DM2SessionCreator from "./components/DM2SessionCreator";
import DM21SessionInfo from "./components/DM21SessionInfo";
import S1PlayerAuth from "./components/S1PlayerAuth";
import S2PlayerProfiles from "./components/S2PlayerProfiles";
import S21PlayerProfileEditor from "./components/S21PlayerProfileEditor";
import SessionDiceRoller from "./components/SessionDiceRoller";
import { Toaster } from "./components/ui/toaster";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const Home = () => {
  const [currentView, setCurrentView] = useState('dm-session-manager'); // Start with DM session manager
  const [navigationData, setNavigationData] = useState(null);

  useEffect(() => {
    // Check URL parameters for dice-roller navigation
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.has('dice-roller')) {
      const sessionId = urlParams.get('sessionId');
      const playerName = urlParams.get('playerName');
      const role = urlParams.get('role');
      const culture = urlParams.get('culture');
      
      if (sessionId && playerName && role) {
        setCurrentView('dice-roller');
        setNavigationData({
          sessionData: {
            sessionId,
            playerName,
            role,
            culture: culture || undefined,
            realName: urlParams.get('realName') || undefined
          }
        });
      }
    }
  }, []);
  
  const helloWorldApi = async () => {
    try {
      const response = await axios.get(`${API}/`);
      console.log(response.data.message);
    } catch (e) {
      console.error(e, `errored out requesting / api`);
    }
  };

  useEffect(() => {
    helloWorldApi();
  }, []);

  const handleNavigation = (view, data = null) => {
    console.log("🚀 NAVIGATION DEBUG: view=", view, "data=", data);
    console.log("🚀 CURRENT currentView before:", currentView);
    setCurrentView(view);
    setNavigationData(data);
    console.log("🚀 NAVIGATION CALLED: Should set currentView to:", view);
  };

  console.log("🚀 APP RENDER: currentView =", currentView);

  if (currentView === 'dm-session-manager') {
    console.log("🚀 RENDERING: DMSessionManager");
    return <DMSessionManager onNavigate={handleNavigation} sessionData={navigationData} />;
  }
  
  if (currentView === 'dm-session-creator') {
    console.log("🚀 RENDERING: DM2SessionCreator");
    return <DM2SessionCreator onNavigate={handleNavigation} sessionData={navigationData?.sessionData} />;
  }
  
  if (currentView === 'dm-session-info') {
    return <DM21SessionInfo onNavigate={handleNavigation} sessionData={navigationData?.sessionData} />;
  }
  
  if (currentView === 'dice-roller') {
    return <DiceRoller onNavigate={handleNavigation} sessionData={navigationData?.sessionData} />;
  }

  return <DMSessionManager onNavigate={handleNavigation} />;
};

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />}>
            <Route index element={<Home />} />
          </Route>
          <Route path="/s1" element={<S1PlayerAuth />} />
          <Route path="/join/:sessionId" element={<S1PlayerAuth />} />
          <Route path="/s2/:sessionId" element={<S2PlayerProfiles />} />
          <Route path="/s21/:sessionId" element={<S21PlayerProfileEditor />} />
          <Route path="/session/:sessionId" element={<SessionDiceRoller />} />
        </Routes>
      </BrowserRouter>
      <Toaster />
    </div>
  );
}

export default App;