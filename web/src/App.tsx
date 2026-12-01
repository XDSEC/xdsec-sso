import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useNavigate,
} from "react-router";
import { configureApiInterceptors } from "@/api/client";
import { sessionQueryKey } from "@/features/auth/session";
import { ThemeProvider } from "@/features/theme/ThemeContext";
import ActivatePage from "@/pages/ActivatePage";
import ForgotPasswordPage from "@/pages/ForgotPasswordPage";
import LoginPage from "@/pages/LoginPage";
import ResetPasswordPage from "@/pages/ResetPasswordPage";

export function createAppQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        refetchOnWindowFocus: false,
      },
    },
  });
}

export function AppRoutes({ queryClient }: { queryClient: QueryClient }) {
  const navigate = useNavigate();

  useEffect(() => {
    configureApiInterceptors({
      onAuthenticationRequired: () => {
        queryClient.setQueryData(sessionQueryKey, null);
        navigate("/login", { replace: true });
      },
    });
  }, [navigate, queryClient]);

  return (
    <ThemeProvider>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/activate" element={<ActivatePage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </ThemeProvider>
  );
}

export default function App() {
  const [queryClient] = useState(() => createAppQueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppRoutes queryClient={queryClient} />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
