import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: '机场经营大亨',
    template: '%s | 机场经营大亨',
  },
  description: '机场模拟经营游戏，建设你的航空帝国！',
  keywords: [
    '机场模拟',
    '经营游戏',
    '航空大亨',
    '模拟经营',
    '航线管理',
  ],
  authors: [{ name: 'Airport Simulator Team' }],
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <head>
        <script 
          src="https://h.api.4399.com/h5mini-2.0/h5api-interface.php"
          async
        />
      </head>
      <body className={`antialiased`}>
        {children}
      </body>
    </html>
  );
}
