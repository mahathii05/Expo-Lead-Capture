// app/(auth)/layout.js
import Providers from "@/components/Providers";

export default function AuthLayout({ children }) {
  return <Providers>{children}</Providers>;
}
