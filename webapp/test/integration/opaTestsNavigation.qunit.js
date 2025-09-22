/* global QUnit */

QUnit.config.autostart = false;

sap.ui.getCore().attachInit(function() {
	"use strict";

	/*
	 * NavigationJourney is separated so that each test page runs fast enough (<30s)
	 */
	sap.ui.require([
		"sap/ui/test/Opa5",
		"lmco/ces/preq/test/integration/arrangements/Startup",
		"lmco/ces/preq/test/integration/NavigationJourney"
	], function (Opa5, Startup) {

		Opa5.extendConfig({
			arrangements: new Startup(),
			viewNamespace: "lmco.ces.preq.view.",
			autoWait: true
		});

		QUnit.start();
	});
});