import { useParams } from 'react-router-dom'
import ProjectActions from '../../studio/ProjectActions.jsx'
import { ProjectLoading } from '../../studio/Projects.jsx'
import useDraft from '../../studio/useDraft.js'
import Workspace from '../../studio/Workspace.jsx'
import BattleEditor from '../../studio/BattleEditor.jsx'
import BattlePreview from './BattlePreview.jsx'
import { createBattle, createEntry, detailSections, hasVisibleEntry, leaderStatuses, presets, sideSections } from './battleModel.js'

function isBattleEmpty(battle) {
  if (!battle) return true
  if (battle.title?.trim() || battle.subtitle?.trim() || battle.summary?.trim() || battle.image?.trim() || battle.caption?.trim()) {
    return false
  }
  if (battle.map?.visible && battle.map?.src?.trim()) return false
  if (Object.values(battle.details || {}).some((list) => Array.isArray(list) && list.some(hasVisibleEntry))) {
    return false
  }
  const activeSides = (battle.sides || []).slice(0, battle.third ? 3 : 2)
  if (activeSides.some((side) => Object.values(side || {}).some((list) => Array.isArray(list) && list.some(hasVisibleEntry)))) {
    return false
  }
  if ((battle.lossesSummary || []).some(hasVisibleEntry) || (battle.lossesTotal || []).some(hasVisibleEntry)) {
    return false
  }
  return true
}

export default function BattleBuilder() {
  const { projectId } = useParams()
  const [battle, setBattle, persistence] = useDraft('Battle', () => createBattle('lutzen-1632'), { projectId, kind: 'battle' })
  if (!battle) return <ProjectLoading error={persistence.error} />
  const hasTitle = Boolean(battle.title?.trim())
  const empty = isBattleEmpty(battle)

  return (
    <Workspace
      title={hasTitle ? battle.title.trim() : 'Battle'}
      subtitle={hasTitle ? 'Battle infobox' : undefined}
      storageKey="battle"
      isEmpty={empty}
      emptyHint="Pick a preset conflict or enter a battle title on the left to see the live infobox here."
      projectActions={<ProjectActions kind="battle" draft={persistence} />}
      exportName={battle.title || 'battle'}
      editor={<BattleEditor {...{ battle, setBattle, presets, createBattle, createEntry, sideSections, detailSections, leaderStatuses }} />}
      preview={<BattlePreview battle={battle} onMarkerMove={(position) => {
        setBattle((current) => ({ ...current, map: { ...current.map, ...position } }))
      }} />}
    />
  )
}
