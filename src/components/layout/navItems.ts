import { LuBuilding2, LuChartBar, LuFolderOpen, LuGlobe, LuSearch, LuShare2, LuUsers } from "react-icons/lu";

// The sidebar's Explore group; the command menu lists the same pages.
export const exploreItems = [
  { to: "/search", label: "Search", icon: LuSearch },
  { to: "/authors", label: "Authors", icon: LuUsers },
  { to: "/institutions", label: "Institutions", icon: LuBuilding2 },
  { to: "/explore-net", label: "Explore Net", icon: LuShare2 },
  { to: "/graph", label: "Graph", icon: LuChartBar },
  { to: "/globe", label: "Globe", icon: LuGlobe },
  { to: "/research", label: "Research", icon: LuFolderOpen },
];
