import { Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { Gate } from "./components/Gate";
import { Shell } from "./components/Shell";
import { AuthPage } from "./pages/AuthPage";
import { Dashboard } from "./pages/Dashboard";
import { Exams } from "./pages/Exams";
import { ExamEditor } from "./pages/ExamEditor";
import { TakeExam } from "./pages/TakeExam";
import { Results } from "./pages/Results";
import { ResultDetail } from "./pages/ResultDetail";
import { Attempts } from "./pages/Attempts";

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
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="/exams" element={<Exams />} />
                  <Route path="/exam/:id" element={<TakeExam />} />
                  <Route path="/results" element={<Results />} />
                  <Route path="/results/:id" element={<ResultDetail />} />
                  <Route
                    path="/create"
                    element={
                      <Gate admin>
                        <ExamEditor />
                      </Gate>
                    }
                  />
                  <Route
                    path="/exams/:id/edit"
                    element={
                      <Gate admin>
                        <ExamEditor />
                      </Gate>
                    }
                  />
                  <Route
                    path="/attempts"
                    element={
                      <Gate admin>
                        <Attempts />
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
