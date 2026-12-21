from django.db import connections
from django.test.runner import DiscoverRunner


class DenticareTestRunner(DiscoverRunner):
    """
    Ejecuta las pruebas sin conexiones persistentes a la base de datos.

    Con CONN_MAX_AGE > 0 (necesario en desarrollo/producción), Django puede
    cerrar la conexión de la base de pruebas entre peticiones cuando la suite
    tarda más que ese tiempo. Eso rompe la transacción con la que TestCase
    aísla cada prueba y produce errores intermitentes de "connection is closed".
    Durante las pruebas cada conexión debe vivir solo lo que dura el test.
    """

    def setup_databases(self, **kwargs):
        self._original_conn_max_age = {}
        for alias in connections:
            connection = connections[alias]
            self._original_conn_max_age[alias] = connection.settings_dict.get(
                "CONN_MAX_AGE", 0
            )
            connection.settings_dict["CONN_MAX_AGE"] = None
            connection.close_at = None
        return super().setup_databases(**kwargs)

    def teardown_databases(self, old_config, **kwargs):
        try:
            return super().teardown_databases(old_config, **kwargs)
        finally:
            for alias, max_age in getattr(
                self, "_original_conn_max_age", {}
            ).items():
                connection = connections[alias]
                connection.settings_dict["CONN_MAX_AGE"] = max_age
                connection.close_at = None
