import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RECstacy-2027",
  description:
    "RECstacy is the flagship cultural festival of the National Institute of Technology Durgapur, organised annually by the Students' Gymkhana. With a legacy spanning over four decades and 46 successful editions, it proudly celebrates its 47th edition. One of Eastern India's vibrant cultural extravaganzas, RECstacy brings together students through music, dance, theatre, literature and exciting competitions. With engaging events, captivating performances and appearances by renowned artists and distinguished personalities, it provides a platform for talent, creativity and meaningful connections, celebrating the true spirit of art, culture and youthful energy.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
