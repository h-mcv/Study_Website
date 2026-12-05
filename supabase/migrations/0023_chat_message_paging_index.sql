-- Supports newest-first polling and older-message cursor queries per room.
create index if not exists chat_messages_room_id_id_desc_idx
  on public.chat_messages (room_id, id desc);
