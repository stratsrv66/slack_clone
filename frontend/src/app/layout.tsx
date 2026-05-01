import type { Metadata } from "next";
import "./globals.css";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { SocketProvider } from "@/components/providers/SocketProvider";
import { AuthHydrator } from "@/components/providers/AuthHydrator";

export const metadata: Metadata = {
  title: "Slack Clone",
  description: "Clone de Slack — messagerie d'équipe en temps réel",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <QueryProvider>
          <AuthHydrator>
            <SocketProvider>{children}</SocketProvider>
          </AuthHydrator>
        </QueryProvider>
      </body>
    </html>
  );
}
