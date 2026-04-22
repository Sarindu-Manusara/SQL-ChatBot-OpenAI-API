import { PromptTemplate } from "@/lib/chat/types";

export const promptTemplates: PromptTemplate[] = [
  {
    id: "revenue-by-branch",
    title: "Revenue by branch",
    category: "Revenue",
    prompt: "Show total sales for last month by branch and highlight the top performer."
  },
  {
    id: "refunds-by-department",
    title: "Refund hotspots",
    category: "Refunds",
    prompt: "Which department had the highest refunds this week, and how large was the gap to the next department?"
  },
  {
    id: "top-customers",
    title: "Top customers",
    category: "Customers",
    prompt: "List the top 10 customers by revenue in March with customer segment."
  },
  {
    id: "shipment-delays",
    title: "Shipment delay notes",
    category: "Operations",
    prompt: "Find shipment delay notes from last week and summarize the branches most affected."
  }
];
