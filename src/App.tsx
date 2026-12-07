import { Navigate, Route, Routes } from "react-router";
import { Layout, STARTSEITE } from "@/components/layout";
import { useRolle } from "@/lib/rolle";
import Portal from "@/pages/portal";
import PortalTicket from "@/pages/portal-ticket";
import Desk from "@/pages/desk";
import TicketSeite from "@/pages/ticket";
import Aenderungen from "@/pages/aenderungen";
import AenderungSeite from "@/pages/aenderung";
import Sla from "@/pages/sla";
import Berichte from "@/pages/berichte";
import Wissen from "@/pages/wissen";
import Ki from "@/pages/ki";
import Prozesse from "@/pages/prozesse";
import Glossar from "@/pages/glossar";

export default function App() {
  const { rolle } = useRolle();
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Navigate to={STARTSEITE[rolle]} replace />} />
        <Route path="portal" element={<Portal />} />
        <Route path="portal/:id" element={<PortalTicket />} />
        <Route path="desk" element={<Desk />} />
        <Route path="tickets/:id" element={<TicketSeite />} />
        <Route path="aenderungen" element={<Aenderungen />} />
        <Route path="aenderungen/:id" element={<AenderungSeite />} />
        <Route path="sla" element={<Sla />} />
        <Route path="berichte" element={<Berichte />} />
        <Route path="wissen" element={<Wissen />} />
        <Route path="ki" element={<Ki />} />
        <Route path="prozesse" element={<Prozesse />} />
        <Route path="glossar" element={<Glossar />} />
        <Route path="*" element={<Navigate to={STARTSEITE[rolle]} replace />} />
      </Route>
    </Routes>
  );
}
