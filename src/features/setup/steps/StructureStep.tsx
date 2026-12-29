/** Dedicated setup step backed by a single (or paired) Structure tab panel. */
import { PageHeader } from '@features/platform/ui'
import Structure from '../../structure/pages/Structure'

export default function StructureStep({
  title, subtitle, breadcrumb, tabs,
}: { title: string; subtitle: string; breadcrumb: string; tabs: number[] }) {
  return (
    <>
      <PageHeader title={title} subtitle={subtitle} breadcrumb={breadcrumb} />
      <Structure onlyTabs={tabs} embedded />
    </>
  )
}
