import './globals.css';
export const metadata = {
  title: 'RUETCampus — Meet a Stranger',
  description: 'A simple anonymous chat space for spontaneous conversations.'
};
export default function RootLayout({ children }) {
  return <html lang="en"><body>{children}</body></html>;
}
