import { Routes, Route } from 'react-router-dom';
import { LandingPage } from './pages/LandingPage';
import { HomePage } from './pages/HomePage';
import { SongEditorPage } from './pages/SongEditorPage';
import { SharedSongPage } from './pages/SharedSongPage';
import { ProtectedRoute } from './components/ProtectedRoute';

function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route
        path="/home"
        element={
          <ProtectedRoute>
            <HomePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/song/:id"
        element={
          <ProtectedRoute>
            <SongEditorPage />
          </ProtectedRoute>
        }
      />
      <Route path="/s/:token" element={<SharedSongPage />} />
    </Routes>
  );
}

export default App;
