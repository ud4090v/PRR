sap.ui.define([
	"./BaseController",
	"sap/ui/model/json/JSONModel",
	"sap/ui/model/Filter",
	"sap/ui/model/FilterOperator",	
	"../model/formatter",
	"sap/m/library"
], function(BaseController, JSONModel, Filter, FilterOperator, formatter, mobileLibrary) {
	"use strict";

	// shortcut for sap.m.URLHelper
	var URLHelper = mobileLibrary.URLHelper;

	function _calculateOrderTotal (fPreviousTotal, oCurrentContext) {
		var fItemTotal = oCurrentContext.getObject().Quantity * oCurrentContext.getObject().UnitPrice;
		return fPreviousTotal + fItemTotal;
	}
	return BaseController.extend("lmco.ces.preq.controller.Item", {

		formatter: formatter,

		/* =========================================================== */
		/* lifecycle methods                                           */
		/* =========================================================== */

		onInit : function () {
			// Model used to manipulate control states. The chosen values make sure,
			// detail page is busy indication immediately so there is no break in
			// between the busy indication for loading the view's meta data
			this._aValidKeys = ["itemDetails","itemAccList", "itemAttachments", "itemNotes"];			
			var oViewModel = new JSONModel({
				busy : false,
				delay : 0,
				selMode: 'None',
				delMode: false,
				lineItemListTitle : this.getResourceBundle().getText("detailLineItemTableHeading"),
				// Set fixed currency on view model (as the OData service does not provide a currency).
				currency : "USD",
				// the sum of all items of this order
				totalOrderAmount: 0,
				selectedTab: ""
			});

			this.oRouter = this.getOwnerComponent().getRouter();

			this.getRouter().getRoute("objectItem").attachPatternMatched(this._onObjectItemMatched, this);

			this.setModel(oViewModel, "itemView");

			this.getOwnerComponent().getModel().metadataLoaded().then(this._onItemMetadataLoaded.bind(this));
		},

		/* =========================================================== */
		/* event handlers                                              */
		/* =========================================================== */

		/* =========================================================== */
		/* begin: internal methods                                     */
		/* =========================================================== */

		/**
		 * Binds the view to the object path and expands the aggregated line items.
		 * @function
		 * @param {sap.ui.base.Event} oEvent pattern match event in route 'object'
		 * @private
		 */
		_onObjectItemMatched : function (oEvent) {

			let _mdl = this.getModel('itemView');
			let _user = this.getUser();

			_mdl.setProperty('/selMode',sap.ui.table.SelectionMode.Single);
			_mdl.setProperty('/delMode',false);

			_mdl.refresh(true);

			var oArguments = oEvent.getParameter("arguments");
			this._sObjectId = oArguments.objectId;
			this._sItemId = oArguments.itemId;
			// Don't show two columns when in full screen mode
			if (this.getModel("appView").getProperty("/layout") !== "EndColumnFullScreen") {
				this.getModel("appView").setProperty("/layout", "ThreeColumnsEndExpanded");
			}
			this.getModel().metadataLoaded().then( function() {
				var sObjectPath = this.getModel().createKey("ItemSet", {
					PrqNo :  this._sObjectId,
					PrqItem : this._sItemId,
					CName : _user.getId()
				});
				this._bindItemView("/" + sObjectPath);
			}.bind(this));
			var oQuery = oArguments["?query"];
			if (oQuery && this._aValidKeys.indexOf(oQuery.tab) >= 0){
				this.getView().getModel("itemView").setProperty("/selectedTab", oQuery.tab);
				this.getRouter().getTargets().display(oQuery.tab);
			} else {
				this.oRouter.navTo("objectItem", {
					objectId: this._sObjectId, 
					itemId: this._sItemId,
					query: {
						tab: "itemDetails"
					}
				}, true);
	
			}
		},

		// onExit: function(oEvent){
		// 	return this.onCloseItemDetailPress(oEvent);
		// },

		/**
		 * Binds the view to the object path. Makes sure that detail view displays
		 * a busy indicator while data for the corresponding element binding is loaded.
		 * @function
		 * @param {string} sObjectPath path to the object to be bound to the view.
		 * @private
		 */
		_bindItemView : function (sObjectPath) {
			// Set busy indicator during view binding
			var oViewModel = this.getModel("itemView");

			// If the view was not bound yet its not busy, only if the binding requests data it is set to busy again
			oViewModel.setProperty("/busy", false);

			this.getView().bindElement({
				path : sObjectPath,
				// parameters: {
				// 	expand: "Customer,Order_Details/Product,Employee"
				// },
				events: {
					change : this._onItemBindingChange.bind(this),
					dataRequested : function () {
						oViewModel.setProperty("/busy", true);
					},
					dataReceived: function () {
						oViewModel.setProperty("/busy", false);
					}
				}
			});
		},

		_onItemBindingChange : function () {
			var oView = this.getView(),
				oElementBinding = oView.getElementBinding();

			// No data for the binding
			if (!oElementBinding.getBoundContext()) {
				this.getRouter().getTargets().display("detailObjectNotFound");
				// if object could not be found, the selection in the master list
				// does not make sense anymore.
				this.getOwnerComponent().oListSelector.clearMasterListSelection();
				return;
			}

			var sPath = oElementBinding.getPath(),
				oResourceBundle = this.getResourceBundle(),
				oObject = oView.getModel().getObject(sPath),
				oViewModel = this.getModel("itemView");

				if(!!oObject){
					this.sObjectId = oObject.PrqNo;
					this.sObjectName = oObject.PrqNo;	
					this.getOwnerComponent().oListSelector.selectAListItem(sPath);
				}
				
				

			

			// oViewModel.setProperty("/shareSendEmailSubject",
			// 	oResourceBundle.getText("shareSendEmailObjectSubject", [sObjectId]));
			// oViewModel.setProperty("/shareSendEmailMessage",
			// 	oResourceBundle.getText("shareSendEmailObjectMessage", [sObjectName, sObjectId, location.href, oObject.ShipName, oObject.EmployeeID, oObject.CustomerID]));
		},

		_onItemMetadataLoaded : function () {
			// Store original busy indicator delay for the detail view
			var iOriginalViewBusyDelay = this.getView().getBusyIndicatorDelay(),
				oViewModel = this.getModel("itemView");
				// oLineItemTable = this.byId("lineItemAccList"),
				// iOriginalLineItemTableBusyDelay = oLineItemTable.getBusyIndicatorDelay();

			// Make sure busy indicator is displayed immediately when
			// detail view is displayed for the first time
			oViewModel.setProperty("/delay", 0);
			oViewModel.setProperty("/lineItemTableDelay", 0);

			// oLineItemTable.attachEventOnce("updateFinished", function() {
			// 	// Restore original busy indicator delay for line item table
			// 	oViewModel.setProperty("/lineItemTableDelay", iOriginalLineItemTableBusyDelay);
			// });

			// Binding the view will set it to not busy - so the view is always busy if it is not bound
			oViewModel.setProperty("/busy", true);
			// Restore original busy indicator delay for the detail view
			oViewModel.setProperty("/delay", iOriginalViewBusyDelay);
		},
		onItemTabSelect : function(oEvent){
			var sSelectedTab = oEvent.getParameter("selectedKey");
			this.oRouter.navTo("objectItem", {
				objectId: this._sObjectId, 
				itemId: this._sItemId,
				query: {
					tab: sSelectedTab
				}
			}, true);

			// this.getRouter().navTo("object", {
			// 	objectId: this._sObjectId,
			// 	query: {
			// 		tab: sSelectedTab
			// 	}
			// }, true);// true without history

		},

		/**
		 * Set the full screen mode to false and navigate to master page
		 */
		onCloseItemDetailPress: function (oEvent) {
			let _mdl = this.getModel();
			let _self = this;
			let _editMode = this.getModel("appView").getProperty("/editMode");

			if(!!_editMode){
				this._cancelEdit(oEvent);	
			} else {
				this.disableItemAccMultiSelection(oEvent);
				var bReplace = !sap.ui.Device.system.phone;
				this.getModel("appView").setProperty("/actionButtonsInfo/endColumn/fullScreen", false);
				// No item should be selected on master after detail page is closed
				this.getOwnerComponent().oListSelector.clearMasterListSelection();
				this.getModel("appView").setProperty("/layout", "TwoColumnsMidExpanded");
				this.getModel("appView").setProperty("/itemView", false);
				this.getRouter().navTo("object", {
					objectId : this._sObjectId
				}, bReplace);
	
			}			

		},

		disableItemAccMultiSelection: function (oEvent) {
			let _mdl = this.getModel('itemView');

			_mdl.setProperty('/delMode',false);
			_mdl.setProperty('/selMode',sap.ui.table.SelectionMode.None);
			_mdl.refresh(true);
			// this.byId("lineItemAccList").setSelectionMode(sap.ui.table.SelectionMode.None);
			// this.byId("__itemAccMultiDelete").setVisible(false);
		},

		onCreateNewItemAcc: function(oEvent){

			let _head = this.getView().getBindingContext().getObject();
			let _newData = {};
			let _self = this;

			_newData.PrqNo 	 = _head.PrqNo;
			_newData.PrqItem = _head.PrqItem;
			_newData.Category = _head.Category;

			this.getOwnerComponent()._oErrorHandler._bMessageOpen = true;

			this.getModel().create('/ItemAccSet', _newData, {
				success: function(oData){
					_self.getModel().refresh(true);
				},
				error: function(oError, oResponse){
					let _msg = JSON.parse(oError.responseText);
					sap.m.MessageBox.error(_msg.error.message.value);
				}
			})
		},

		onItemAccDelete: function(oEvent){
			let _self = this;
			let _key = oEvent.oSource.getBindingContext().sPath;
			oEvent.oSource.getModel().remove(_key, {
				success: function(oData){
					_self.getModel().refresh(true);
				},
				error: function(oError, oResponse){
					let _msg = JSON.parse(oError.responseText);
					sap.m.MessageBox.error(_msg.error.message.value);
				}
			})
		},		
		enableItemAccMultiSelection: function (oEvent) {
			let _mdl = this.getModel('itemView');
			let _mode = _mdl.getProperty('/selMode');

			if (sap.ui.table.SelectionMode.None === _mode) {
			// if (sap.ui.table.SelectionMode.None === this.byId("lineItemAccList").getSelectionMode()) {
				_mdl.setProperty('/selMode',sap.ui.table.SelectionMode.MultiToggle);
				_mdl.setProperty('/delMode',true);
				// this.byId("lineItemAccList").setSelectionMode(sap.ui.table.SelectionMode.MultiToggle);
				// this.byId("__itemAccMultiDelete").setVisible(true);
			} else {
				_mdl.setProperty('/selMode',sap.ui.table.SelectionMode.None);
				_mdl.setProperty('/delMode',false);
				// this.byId("lineItemAccList").setSelectionMode(sap.ui.table.SelectionMode.None);
				// this.byId("__itemAccMultiDelete").setVisible(false);
			}
			_mdl.refresh(true);
		},




		deleteSelectedItemsAcc: function(oEvent){
			let _selInd = this.byId("lineItemAccList").getSelectedIndices();
			let _self = this;
			let _mdl = this.getModel();

			let _rows = [];

			this.byId("lineItemAccList").getSelectedIndices().forEach((ii)=>{
				if(_self.byId("lineItemAccList").getContextByIndex(ii)){
					_rows.push(_self.byId("lineItemAccList").getContextByIndex(ii).getObject());
				}			
			})

			this.deleteAccItems({Data:_rows})
				.done(function(oData){
					_mdl.refresh(true);
				})
		},

		deleteAccItems: function (param, oContext) {
			var _p = param || {};
			var _self = this;
			let _mdl = this.getModel();
			var _promise = _p.Promise || $.Deferred();
			var _data = (_p)?_p.Data||{}:{};
			let _user = this.getUser();
			

			var f_delete = function(oItem,oPromise){
				let _pp = oPromise || $.Deferred();

				var key = _mdl.createKey("/ItemAccSet", {
					"PrqNo": oItem.PrqNo,
					"PrqItem": oItem.PrqItem,
					"PrqItemAcc": oItem.PrqItemAcc,
					'aUser': _user.getId()
				});

				_mdl.remove(key,
					{
						success: function (data) {
							_pp.resolve(data);
						},
						error: function (error) {
							_pp.reject(error);
						}
					}
				);

				return _pp;
			};

			var _delWIUser = [];

			_data.forEach(function(oItem){
				var _p = $.Deferred();
				_delWIUser.push(f_delete(oItem,_p));
			})

			$.when.apply($, _delWIUser).then(function (data) {
				_promise.resolve(data);
			})

			return _promise;
		},


		/**
		 * Toggle between full and non full screen mode.
		 */
		toggleFullScreen: function () {
			var bFullScreen = this.getModel("appView").getProperty("/actionButtonsInfo/endColumn/fullScreen");
			this.getModel("appView").setProperty("/actionButtonsInfo/endColumn/fullScreen", !bFullScreen);
			if (!bFullScreen) {
				// store current layout and go full screen
				this.getModel("appView").setProperty("/previousLayout", this.getModel("appView").getProperty("/layout"));
				this.getModel("appView").setProperty("/layout", "EndColumnFullScreen");
			} else {
				// reset to previous layout
				this.getModel("appView").setProperty("/layout",  this.getModel("appView").getProperty("/previousLayout"));
			}

		},
		onSplitChange: function(oEvent){
			let _ctx = oEvent.oSource.getBindingContext(),
				_obj = _ctx.getObject(),
				_mdl = _ctx.oModel,
				_val = oEvent.oSource.getValue(),
				_sp = _ctx.sPath;

			_mdl.setProperty(_sp+'/LineSplit',_val.toFixed(2));

		}

	});
});