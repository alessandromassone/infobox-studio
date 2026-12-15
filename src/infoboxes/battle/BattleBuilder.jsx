import { useParams } from 'react-router-dom'
import ProjectActions from '../../studio/ProjectActions.jsx'
import { ProjectLoading } from '../../studio/Projects.jsx'
import useDraft from '../../studio/useDraft.js'
import Workspace from '../../studio/Workspace.jsx'
import BattleEditor from '../../studio/BattleEditor.jsx'
import BattlePreview from './BattlePreview.jsx'
import { createBattle, createEntry, detailSections, leaderStatuses, presets, sideSections } from './battleModel.js'

export default function BattleBuilder() {
  const { projectId } = useParams()
  const [battle, setBattle, persistence] = useDraft('Battle', () => createBattle('lutzen-1632'), { projectId, kind: 'battle' })
  if (!battle) return <ProjectLoading error={persistence.error} />
  return (
    <Workspace
      title="Battle"
      projectActions={<ProjectActions kind="battle" document={battle} draft={persistence} />}
      exportName={battle.title || 'battle'}
      editor={<BattleEditor {...{ battle, setBattle, presets, createBattle, createEntry, sideSections, detailSections, leaderStatuses }} />}
      preview={<BattlePreview battle={battle} onMarkerMove={(position) => {
        setBattle((current) => ({ ...current, map: { ...current.map, ...position } }))
      }} />}
    />
  )
}
