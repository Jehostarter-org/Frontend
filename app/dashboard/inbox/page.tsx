import { redirect } from "next/navigation";

// Private chats live in Community → Chats; notifications live on the Activity
// page (the bell). This address is kept so old links still open the chats.
export default function InboxPage() {
  redirect("/dashboard/community?tab=messages");
}
