import NavBar from "./NavLink";

export default function PanelLayout({ children }) {
  return (
    <div className="min-h-screen md:flex">
      <NavBar />
      <div className="mx-auto w-full max-w-md pb-24 md:max-w-3xl md:flex-1 md:px-6 md:pb-16">{children}</div>
    </div>
  );
}
