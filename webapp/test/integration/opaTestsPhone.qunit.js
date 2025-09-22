/* global QUnit */

QUnit.config.autostart = false;

sap.ui.getCore().attachInit(function() {
	"use strict";

	sap.ui.require([
		"lmco/ces/preq/test/integration/PhoneJourneys"
	], function() {
		QUnit.start();
	});
});