import "./globals.css";

export const metadata = {
  title: "Eventify | Discover Events. Create Experiences.",
  description:
    "Discover extraordinary events, book tickets, and create unforgettable experiences with Eventify.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
