import { Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { Gate } from "./components/Gate";
import { Shell } from "./components/Shell";
import { AuthPage } from "./pages/AuthPage";
import { DashboardPage } from "./pages/DashboardPage";
import { ExamsPage } from "./pages/ExamsPage";
import { ExamEditorPage } from "./pages/ExamEditorPage";
import { TakeExamPage } from "./pages/TakeExamPage";
import { ResultsPage } from "./pages/ResultsPage";
import { AttemptReviewPage } from "./pages/AttemptReviewPage";
import { AttemptsPage } from "./pages/AttemptsPage";
import { LiveProctorPage } from "./pages/LiveProctorPage";
import { GradingQueuePage } from "./pages/GradingQueuePage";
import { ProfilePage } from "./pages/ProfilePage";

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/register" element={<AuthPage mode="register" />} />
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route
          path="*"
          element={
            <Gate>
              <Shell>
                <Routes>
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/exams" element={<ExamsPage />} />
                  <Route path="/exam/:id" element={<TakeExamPage />} />
                  <Route path="/results" element={<ResultsPage />} />
                  <Route path="/results/:id" element={<AttemptReviewPage />} />
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route
                    path="/grading"
                    element={
                      <Gate admin>
                        <GradingQueuePage />
                      </Gate>
                    }
                  />
                  <Route
                    path="/live"
                    element={
                      <Gate admin>
                        <LiveProctorPage />
                      </Gate>
                    }
                  />
                  <Route
                    path="/create"
                    element={
                      <Gate admin>
                        <ExamEditorPage />
                      </Gate>
                    }
                  />
                  <Route
                    path="/edit/:id"
                    element={
                      <Gate admin>
                        <ExamEditorPage />
                      </Gate>
                    }
                  />
                  <Route
                    path="/attempts"
                    element={
                      <Gate admin>
                        <AttemptsPage />
                      </Gate>
                    }
                  />
                  <Route path="*" element={<Navigate to="/dashboard" replace />} />
                </Routes>
              </Shell>
            </Gate>
          }
        />
      </Routes>
    </AuthProvider>
  );
}
