import { SessionNavBar } from "@/components/ui/sidebar"

export function SidebarDemo() {
  return (
    <div className="flex h-screen w-screen flex-row">
      <SessionNavBar routes={[]} />
      <main className="flex h-screen grow flex-col overflow-auto bg-gray-50">
        <div className="p-8">
            <h1 className="text-2xl font-bold">Sidebar Demo Content</h1>
            <p className="mt-4">Hover over the sidebar on the left to expand it.</p>
        </div>
      </main>
    </div>
  );
}
