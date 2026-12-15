import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import llm_ops


class TestLlmOps(unittest.TestCase):
    def test_unpack_song_extracts_json_source_metadata(self):
        row = {
            "title": "Time of Our Life",
            "artist": "DAY6",
            "normalized_key": "day6::timeofourlife",
            "genre_tag": "pop",
            "raw_bpm": 175.4,
            "running_bpm": 175,
            "running_score": 92.1,
            "duration_sec": 205,
            "source": json.dumps({"g": "band", "t_ko": "한 페이지가 될 수 있게", "a_ko": "DAY6", "pop": 95}),
        }
        song = llm_ops.unpack_song(row)
        self.assertEqual(song["genre_tag"], "band")
        self.assertEqual(song["title_ko"], "한 페이지가 될 수 있게")
        self.assertEqual(song["raw_bpm"], 175.4)
        self.assertEqual(song["popularity_score"], 95)

    def test_extract_curated_artists_reads_ts_clusters(self):
        curated = llm_ops.extract_curated_artists()
        self.assertIn("DAY6", curated)
        self.assertIn("NewJeans", curated)
        self.assertGreater(len(curated), 50)

    def test_audit_tracks_writes_and_resumes_checkpoint(self):
        sample_songs = [
            {
                "normalized_key": "k1",
                "title": "Intro (Skit)",
                "artist": "TestArtist",
                "genre_tag": "hiphop",
                "raw_bpm": 160,
                "duration_sec": 42,
            },
            {
                "normalized_key": "k2",
                "title": "한 페이지가 될 수 있게",
                "artist": "DAY6",
                "genre_tag": "band",
                "raw_bpm": 175,
                "duration_sec": 205,
            },
        ]
        mock_response = (
            {
                "items": [
                    {
                        "id": 0,
                        "running_fit": False,
                        "suggested_genre": "hiphop",
                        "bpm_suspect": "ok",
                        "mood_tags": ["warmup"],
                        "reason": "짧은 스킷 트랙",
                    },
                    {
                        "id": 1,
                        "running_fit": True,
                        "suggested_genre": "band",
                        "bpm_suspect": "ok",
                        "mood_tags": ["sprint", "interval"],
                        "reason": "",
                    },
                ]
            },
            {"wall_s": 0.5, "prompt_tok": 100, "prompt_tps": 200.0, "eval_tok": 60, "eval_tps": 120.0},
        )

        with tempfile.TemporaryDirectory() as tmp:
            songs_file = Path(tmp) / "songs.json"
            out_file = Path(tmp) / "audit.jsonl"
            songs_file.write_text(json.dumps(sample_songs, ensure_ascii=False), encoding="utf-8")

            args = type(
                "Args",
                (),
                {
                    "songs": str(songs_file),
                    "out": str(out_file),
                    "limit": 10,
                    "batch_size": 10,
                    "fresh": False,
                    "model": "gemma4:26b",
                    "base_url": "http://localhost:11434",
                },
            )()

            with patch.object(llm_ops, "call_ollama_json", return_value=mock_response) as mock_call:
                llm_ops.cmd_audit_tracks(args)
                self.assertEqual(mock_call.call_count, 1)
                self.assertEqual(llm_ops.load_done_keys(out_file), {"k1", "k2"})

                # Second run must skip already-checkpointed tracks
                llm_ops.cmd_audit_tracks(args)
                self.assertEqual(mock_call.call_count, 1)


if __name__ == "__main__":
    unittest.main()
