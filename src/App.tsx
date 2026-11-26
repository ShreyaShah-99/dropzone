import { Route, Routes } from "react-router-dom";
import { Protected } from "./api";
import { Forgot, Login, Register, Reset, VerifyEmail } from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import Landing from "./pages/Landing";
import Launch from "./pages/Launch";
import MyDetails from "./pages/MyDetails";
import RegistrationDetail from "./pages/RegistrationDetail";
import Wizard from "./pages/Wizard";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<Forgot />} />
      <Route path="/reset-password" element={<Reset />} />
      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route path="/new" element={<Protected><Wizard /></Protected>} />
      <Route path="/app" element={<Protected><Dashboard /></Protected>} />
      <Route path="/app/details" element={<Protected><MyDetails /></Protected>} />
      <Route path="/app/r/:id" element={<Protected><RegistrationDetail /></Protected>} />
      <Route path="/app/r/:id/edit" element={<Protected><Wizard /></Protected>} />
      <Route path="/go/:id" element={<Protected><Launch /></Protected>} />
      <Route path="*" element={<Landing />} />
    </Routes>
  );
}
