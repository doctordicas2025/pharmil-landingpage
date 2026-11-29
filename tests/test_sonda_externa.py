"""Verifica o passo de atendimento do Actions com respostas locais."""
from contextlib import redirect_stdout
from io import StringIO
from itertools import takewhile
from pathlib import Path
import subprocess
import textwrap
import unittest
from unittest.mock import patch


WORKFLOW = (Path(__file__).resolve().parents[1] / ".github/workflows/saude-do-banco.yml").read_text("utf-8")
ENDERECO = "https://dashboard.pharmilmed.com/api/saude/atendimento"


class SondaExterna(unittest.TestCase):
    def executar(self, respostas):
        inicio = "        shell: python\n        run: |\n"
        self.assertIn(inicio, WORKFLOW)
        linhas = WORKFLOW.split(inicio, 1)[1].splitlines()
        passo = takewhile(lambda linha: not linha.strip() or linha.startswith(" " * 10), linhas)
        script = textwrap.dedent("\n".join(passo))
        saida = StringIO()
        with patch("subprocess.run", side_effect=respostas) as curl, patch("time.sleep") as esperar, redirect_stdout(saida):
            with self.assertRaises(SystemExit) as fim:
                exec(compile(script, "saude-do-banco.yml", "exec"), {})
        for chamada in curl.call_args_list:
            argumentos = chamada[0][0]
            self.assertEqual(argumentos[-1], ENDERECO)
            self.assertIn("--max-time", argumentos)
            self.assertIn("--max-filesize", argumentos)
            self.assertNotIn("--location", argumentos)
        if esperar.called:
            self.assertGreaterEqual(esperar.call_args[0][0], 10)
        return fim.exception.code, curl.call_count, esperar.call_count, saida.getvalue()

    def test_banco_e_atendimento_rodando_independentemente(self):
        banco = WORKFLOW.index("https://dashboard.pharmilmed.com/api/saude")
        self.assertIn("if: ${{ !cancelled() }}", WORKFLOW[banco:WORKFLOW.index("shell: python")])
        self.assertIn("permissions: {}", WORKFLOW)

    def test_push_so_valida_o_proprio_monitor_na_main(self):
        self.assertIn(
            "  push:\n    branches: [main]\n    paths:\n      - '.github/workflows/saude-do-banco.yml'\n",
            WORKFLOW,
        )

    def test_saudavel_na_primeira_leitura(self):
        self.assertEqual(self.executar([self.resposta(200, b'{"ok":true}')])[:3], (0, 1, 0))

    def test_falha_transitoria_retorna_ao_normal(self):
        timeout = subprocess.CompletedProcess([], 28, b"\n000")
        self.assertEqual(self.executar([timeout, self.resposta(200, b'{"ok":true}')])[:3], (0, 2, 1))

    def test_falha_persistente_incluindo_http_200_com_conteudo_incorreto(self):
        for status, corpo in ((503, b'{"ok":true}'), (302, b'{"ok":true}'), (200, b'{"ok":false}'),
                              (200, b'{"ok":1}'), (200, b"texto-confidencial"), (200, b"[]")):
            with self.subTest(status=status, corpo=corpo):
                codigo, consultas, esperas, log = self.executar([self.resposta(status, corpo)] * 2)
                self.assertEqual((codigo, consultas, esperas), (1, 2, 1))
                self.assertEqual(log.count("::error::"), 1)
                self.assertNotIn("texto-confidencial", log)

    @staticmethod
    def resposta(status, corpo):
        return subprocess.CompletedProcess([], 0, corpo + b"\n" + str(status).encode("ascii"))


if __name__ == "__main__":
    unittest.main()
