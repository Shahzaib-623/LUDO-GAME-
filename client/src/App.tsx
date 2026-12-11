import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { GameSessionProvider } from './context/GameSessionContext';
import { SettingsProvider } from './context/SettingsContext';
import { AuthScreen } from './screens/AuthScreen';
import { CreateRoomScreen } from './screens/CreateRoomScreen';
import { GameBoardScreen } from './screens/GameBoardScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { JoinRoomScreen } from './screens/JoinRoomScreen';
import { LeaderboardScreen } from './screens/LeaderboardScreen';
import { MainMenuScreen } from './screens/MainMenuScreen';
import { MatchmakingScreen } from './screens/MatchmakingScreen';
import { OnlineGameScreen } from './screens/OnlineGameScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { ResultsScreen } from './screens/ResultsScreen';
import { SelectModeScreen } from './screens/SelectModeScreen';
import { SelectPlayersScreen } from './screens/SelectPlayersScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { SplashScreen } from './screens/SplashScreen';
import { WaitingLobbyScreen } from './screens/WaitingLobbyScreen';

export default function App() {
  return (
    <SettingsProvider>
      <AuthProvider>
        <GameSessionProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<SplashScreen />} />
              <Route path="/auth" element={<AuthScreen />} />
              <Route path="/menu" element={<MainMenuScreen />} />
              <Route path="/mode" element={<SelectModeScreen />} />
              <Route path="/players" element={<SelectPlayersScreen />} />
              <Route path="/play" element={<GameBoardScreen />} />
              <Route path="/create-room" element={<CreateRoomScreen />} />
              <Route path="/join-room" element={<JoinRoomScreen />} />
              <Route path="/join/:code" element={<JoinRoomScreen />} />
              <Route path="/matchmaking" element={<MatchmakingScreen />} />
              <Route path="/lobby/:code" element={<WaitingLobbyScreen />} />
              <Route path="/online/:code" element={<OnlineGameScreen />} />
              <Route path="/results" element={<ResultsScreen />} />
              <Route path="/profile" element={<ProfileScreen />} />
              <Route path="/leaderboard" element={<LeaderboardScreen />} />
              <Route path="/history" element={<HistoryScreen />} />
              <Route path="/settings" element={<SettingsScreen />} />
              <Route path="*" element={<Navigate to="/menu" replace />} />
            </Routes>
          </BrowserRouter>
        </GameSessionProvider>
      </AuthProvider>
    </SettingsProvider>
  );
}
