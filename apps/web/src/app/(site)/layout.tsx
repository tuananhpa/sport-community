import { Live } from "@/components/Live";
import { ChatBot } from "@/components/ChatBot";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="site bg-white text-night overflow-x-clip">
      {/* Without script, entrance animations would leave content hidden: show everything as-is. */}
      <noscript>
        <style>{`[data-reveal]{opacity:1!important;transform:none!important;clip-path:none!important}`}</style>
      </noscript>
      {children}
      <Live ms={0} />
      <ChatBot />
    </div>
  );
}
