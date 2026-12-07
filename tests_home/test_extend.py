import unittest
import asyncio
from types import SimpleNamespace as NS
from unittest.mock import AsyncMock
from music_assistant_models.errors import InvalidDataError
from opendeezer_family import FamilyProvider


class ExtendTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.rooms = [NS(player_id=x, display_name=x, available=True,
                         group_members=[], synced_to=None, active_group=None)
                      for x in ['source', 'bedroom', 'bathroom']]
        self.group = NS(player_id='syncgroup_floor', display_name='Floor', available=True,
                        group_members=[], synced_to=None, active_group=None)
        self.all = self.rooms + [self.group]
        self.queue = NS(queue_id='source', state='playing', current_item=NS(queue_item_id='track-42'),
                        corrected_elapsed_time=53)
        self.p = object.__new__(FamilyProvider)
        self.p.mass = NS(players=NS(all_players=lambda *a:self.all,
                         get_player=lambda pid,*a:next((p for p in self.all if p.player_id==pid),None),
                         get_active_queue=lambda p:self.queue,
                         cmd_set_members=AsyncMock(),cmd_ungroup=AsyncMock()),
                         config=NS(get_raw_player_config_value=lambda *a:['bedroom','bathroom']),
                         player_queues=NS(transfer_queue=AsyncMock(),play_media=AsyncMock(),
                                          stop=AsyncMock(),play=AsyncMock()))
        self.p._flows={}

    async def test_extend_joins_existing_clock_without_restarting_or_transferring(self):
        await self.p.extend('source','Floor')
        self.p.mass.players.cmd_set_members.assert_awaited_once_with('source',player_ids_to_add=['bedroom','bathroom'])
        self.p.mass.player_queues.transfer_queue.assert_not_awaited()
        self.p.mass.player_queues.play_media.assert_not_awaited()
        self.p.mass.players.cmd_ungroup.assert_not_awaited()
        self.assertEqual(self.queue.corrected_elapsed_time,53)

    async def test_extend_from_follower_uses_actual_leader(self):
        self.rooms[1].synced_to='source'
        self.rooms[0].group_members=['source','bedroom']
        await self.p.extend('bedroom','Floor')
        self.p.mass.players.cmd_set_members.assert_awaited_once_with('source',player_ids_to_add=['bathroom'])

    async def test_no_playback_refuses_without_touching_players(self):
        self.queue.state='idle'
        with self.assertRaises(InvalidDataError):await self.p.extend('source','Floor')
        self.p.mass.players.cmd_set_members.assert_not_awaited()

    async def test_offline_members_skipped_and_new_preset_members_automatic(self):
        self.rooms[1].available=False
        await self.p.extend('source','Floor')
        self.p.mass.players.cmd_set_members.assert_awaited_once_with('source',player_ids_to_add=['bathroom'])

    async def test_unknown_destination_refuses(self):
        with self.assertRaises(InvalidDataError):await self.p.extend('source','missing')
        self.p.mass.players.cmd_set_members.assert_not_awaited()

    async def test_named_group_stop_controls_only_matching_adhoc_group(self):
        self.p.mass.config.get_raw_player_config_value=lambda *a:['source','bedroom','bathroom']
        self.rooms[0].group_members=['source','bedroom','bathroom']
        self.rooms[1].synced_to=self.rooms[2].synced_to='source'
        await self.p.control('Floor','stop')
        self.p.mass.player_queues.stop.assert_awaited_once_with('source')
        self.p.mass.players.cmd_ungroup.assert_not_awaited()

    async def test_floor_stop_does_not_stop_source_on_other_floor(self):
        self.rooms[0].group_members=['source','bedroom','bathroom']
        self.rooms[1].synced_to=self.rooms[2].synced_to='source'
        await self.p.control('Floor','stop')
        self.assertEqual([c.args[0] for c in self.p.mass.player_queues.stop.await_args_list],['bedroom','bathroom'])
        self.assertEqual([c.args[0] for c in self.p.mass.players.cmd_ungroup.await_args_list],['bedroom','bathroom'])
        self.p.mass.players.cmd_set_members.assert_awaited_once_with('source',player_ids_to_remove=['bedroom','bathroom'])

    async def test_universal_player_uses_resolved_protocol_membership(self):
        self.p.mass.config.get_raw_player_config_value=lambda *a:['source','bedroom','bathroom']
        self.rooms[0].state=NS(group_members=['source','bedroom','bathroom'])
        await self.p.control('Floor','stop')
        self.p.mass.player_queues.stop.assert_awaited_once_with('source')

    async def test_transport_waits_until_native_detach_is_published(self):
        room=self.rooms[1]
        room.state=NS(synced_to='source',active_group=None,group_members=[])
        async def detach(pid):
            async def publish():
                await asyncio.sleep(.06)
                room.state.synced_to=None
            asyncio.create_task(publish())
        async def stop(pid):
            self.assertIsNone(room.state.synced_to,'Must not forward stop to old leader')
        self.p.mass.players.cmd_ungroup.side_effect=detach
        self.p.mass.player_queues.stop.side_effect=stop
        await self.p.control('bedroom','stop')
