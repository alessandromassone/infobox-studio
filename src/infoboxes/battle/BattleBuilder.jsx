import useDraft from '../../studio/useDraft.js'
import Workspace from '../../studio/Workspace.jsx'
import BattleEditor from '../../studio/BattleEditor.jsx'
import BattlePreview from './BattlePreview.jsx'
import { createBattle, createEntry, detailSections, leaderStatuses, presets, sideSections } from './battleModel.js'

export default function BattleBuilder() {
  const [battle, setBattle] = useDraft('Battle', () => createBattle('lutzen-1632'))
  return (
    <Workspace
      title="Battaglia"
      exportName={battle.title || 'battaglia'}
      editor={<BattleEditor {...{ battle, setBattle, presets, createBattle, createEntry, sideSections, detailSections, leaderStatuses }} />}
      preview={<BattlePreview battle={battle} onMarkerMove={(position) => {
        setBattle((current) => ({ ...current, map: { ...current.map, ...position } }))
      }} />}
    />
  )
}
